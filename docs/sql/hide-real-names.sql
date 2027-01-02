-- Takes real names from Google accounts out of public view.
-- Run by hand on production AFTER the new version is live, and only with the owner's yes.
-- The old version still gives new Google accounts their real name, so a run before the deploy
-- would have to be repeated. Safe to run again at any time: a second run changes nothing.
--
-- What it changes (accounts with no password only, which means they came from Google):
--   A. Sign-up never finished: pilot name and account name both become one unused Pilot-######.
--      The player still chooses a name when they come back and finish.
--   B. No pilot at all: the account name becomes an unused Pilot-######.
--   C. Sign-up finished and a name chosen, but the account name is still the old one (until
--      2026-11-17 only the pilot name was changed): the account name becomes the chosen pilot
--      name. Chat, boards, quickposts and the lounge show the account name.
--   D. Stored fights of all of these accounts: the old name in opponentName and logText becomes
--      the new one. Land battle reports too, once the fleet tables exist.
--
-- What it does not change:
--   * Accounts with a password. They typed their own name.
--   * Group N: sign-up finished before 2026-04-15, when it did not ask for a name, and the pilot
--     is still called what Google sent. These players have used that name for months, so renaming
--     them is a separate decision. Set rename_never_asked to true below to include them.
--   * Anything players wrote themselves: messages, posts, syndicate names.
--   * Player reports. Only admins see those, and they are evidence.
--   * Account.id_token, which holds the Google name and is never shown. It is read to find old names.
--
-- It waits 3 seconds at most for a lock. If it stops with "lock timeout" or "deadlock detected",
-- nothing was changed: run it again. There is no undo except the backup branch, so make that first.
-- Open pages can show an old name for another minute.

-- 1) Read-only count. Prints numbers, never names.
SELECT
  COUNT(*) FILTER (WHERE p."id" IS NOT NULL AND p."appearanceNeedsSetup"
    AND (p."callsign" !~ '^Pilot-[0-9]{6}$' OR u."name" IS DISTINCT FROM p."callsign")) AS a_unfinished,
  COUNT(*) FILTER (WHERE p."id" IS NULL AND u."name" !~ '^Pilot-[0-9]{6}$')             AS b_no_pilot,
  COUNT(*) FILTER (WHERE NOT p."appearanceNeedsSetup"
    AND u."name" IS DISTINCT FROM p."callsign")                                         AS c_old_account_name
FROM "User" u
LEFT JOIN "PilotState" p ON p."userId" = u."id"
WHERE u."hashedPassword" IS NULL;

-- Group N, also read-only and numbers only.
SELECT COUNT(DISTINCT u."id") AS n_never_asked
FROM "User" u
JOIN "PilotState" p ON p."userId" = u."id" AND NOT p."appearanceNeedsSetup"
JOIN "Account" a ON a."userId" = u."id" AND a."provider" = 'google' AND a."id_token" LIKE '%.%.%'
CROSS JOIN LATERAL (SELECT translate(split_part(a."id_token", '.', 2), '-_', '+/') AS body) t
CROSS JOIN LATERAL (
  SELECT convert_from(decode(rpad(t.body, (ceil(length(t.body) / 4.0) * 4)::int, '='), 'base64'), 'UTF8')::jsonb ->> 'name' AS real
) g
WHERE u."hashedPassword" IS NULL AND u."createdAt" < '2026-04-14 17:27:39'
  AND p."callsign" IN (
    left(btrim(g.real), 24),
    btrim(left(btrim(regexp_replace(regexp_replace(g.real, '[^a-zA-Z0-9 _-]', '', 'g'), '\s+', ' ', 'g')), 24))
  );

-- 2) The change. Review the counts first, then run this block on its own.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';

DO $$
DECLARE
  rename_never_asked CONSTANT boolean := false;
  -- When sign-up began to ask for a name (UTC).
  name_question_from CONSTANT timestamp := '2026-04-14 17:27:39';
  neutral            CONSTANT text := '^Pilot-[0-9]{6}$';

  acct       record;
  pilot      record;
  user_name  text;
  token      text;
  real_name  text;
  clean_name text;
  old_names  text[];
  their_logs text[];
  old_name   text;
  new_name   text;
  needs_new  boolean;
  attempt    int;
  renamed    int := 0;
BEGIN
  -- Who was fought in each log, indexed. A name that was taken got four digits at the end.
  CREATE TEMP TABLE fought ON COMMIT DROP AS
    SELECT "id", "opponentName" AS name,
           CASE WHEN "opponentName" ~ '-[0-9]{4}$' THEN left("opponentName", -5) END AS plain_name
    FROM "BattleLog";
  CREATE INDEX ON fought (name);
  CREATE INDEX ON fought (plain_name);
  ANALYZE fought;

  -- Pilots are locked in the same order as a fight locks them.
  FOR acct IN
    SELECT u."id" AS user_id, u."createdAt" AS created_at FROM "User" u
    WHERE u."hashedPassword" IS NULL ORDER BY u."id" COLLATE "C"
  LOOP
    SELECT "id", "callsign", "appearanceNeedsSetup" AS unfinished INTO pilot
      FROM "PilotState" WHERE "userId" = acct.user_id FOR UPDATE;
    SELECT "name" INTO user_name
      FROM "User" WHERE "id" = acct.user_id AND "hashedPassword" IS NULL FOR UPDATE;
    CONTINUE WHEN NOT FOUND;

    -- What Google sent, as the game stored it before and after 2026-11-17.
    real_name := NULL;
    SELECT translate(split_part("id_token", '.', 2), '-_', '+/') INTO token
      FROM "Account" WHERE "userId" = acct.user_id AND "provider" = 'google' AND "id_token" LIKE '%.%.%' LIMIT 1;
    BEGIN
      real_name := convert_from(decode(rpad(token, (ceil(length(token) / 4.0) * 4)::int, '='), 'base64'), 'UTF8')::jsonb ->> 'name';
    EXCEPTION WHEN data_exception THEN
      RAISE NOTICE 'A Google token could not be read. Old fights of that account are searched by its current names only.';
    END;
    clean_name := btrim(left(btrim(regexp_replace(regexp_replace(real_name, '[^a-zA-Z0-9 _-]', '', 'g'), '\s+', ' ', 'g')), 24));
    real_name  := left(btrim(real_name), 24);

    needs_new := CASE
      WHEN pilot."id" IS NULL THEN user_name !~ neutral
      WHEN pilot.unfinished THEN pilot."callsign" !~ neutral OR user_name IS DISTINCT FROM pilot."callsign"
      ELSE rename_never_asked AND acct.created_at < name_question_from AND pilot."callsign" IN (real_name, clean_name)
    END;

    new_name := pilot."callsign";
    IF needs_new THEN
      attempt := 0;
      LOOP
        attempt := attempt + 1;
        IF attempt > 50 THEN RAISE EXCEPTION 'No unused neutral name found. Nothing was changed.'; END IF;
        new_name := 'Pilot-' || (100000 + floor(random() * 900000))::int;
        -- The lock the game takes before it hands out a name.
        PERFORM pg_advisory_xact_lock(hashtext('callsign:' || lower(new_name)));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM "PilotState" WHERE lower("callsign") = lower(new_name))
              AND NOT EXISTS (SELECT 1 FROM "User" WHERE lower("name") = lower(new_name));
      END LOOP;
    END IF;
    CONTINUE WHEN new_name IS NULL;

    IF user_name IS DISTINCT FROM new_name THEN
      UPDATE "User" SET "name" = new_name WHERE "id" = acct.user_id;
      renamed := renamed + 1;
    END IF;
    CONTINUE WHEN pilot."id" IS NULL;
    IF pilot."callsign" <> new_name THEN
      UPDATE "PilotState" SET "callsign" = new_name WHERE "id" = pilot."id";
    END IF;

    -- Longest first, so a name inside a longer one is not replaced early.
    SELECT array_agg(name ORDER BY length(name) DESC) INTO old_names
      FROM (SELECT DISTINCT unnest(ARRAY[pilot."callsign", user_name, real_name, clean_name]) AS name) n
      WHERE name <> new_name AND name <> '' AND name !~ neutral;
    CONTINUE WHEN old_names IS NULL;

    -- The other side of each fight. Two pilots can share a name, so the two logs must match:
    -- same moment and text, opposite result. A neutral name also covers logs without a
    -- partner, as long as no other pilot has the old name.
    SELECT array_agg(theirs."id") INTO their_logs
      FROM fought JOIN "BattleLog" theirs ON theirs."id" = fought."id" AND theirs."opponentName" = fought.name
      WHERE (fought.name = ANY (old_names) OR (fought.plain_name = btrim(left(clean_name, 19)) AND fought.name <> new_name))
        AND theirs."pilotId" <> pilot."id"
        AND (
          EXISTS (
            SELECT 1 FROM "BattleLog" mine
            WHERE mine."pilotId" = pilot."id" AND mine."roundsCount" = theirs."roundsCount" AND mine."result" <> theirs."result"
              AND mine."createdAt" BETWEEN theirs."createdAt" - interval '5 seconds' AND theirs."createdAt" + interval '5 seconds'
              AND (mine."logText" = theirs."logText" OR '[Battle log hidden by attacker]' IN (mine."logText", theirs."logText")))
          OR (needs_new AND NOT EXISTS (
            SELECT 1 FROM "PilotState" other WHERE other."callsign" = theirs."opponentName" AND other."id" <> pilot."id"))
        );
    UPDATE "BattleLog" SET "opponentName" = new_name WHERE "id" = ANY (their_logs);

    -- The text of both logs, whole names only.
    FOREACH old_name IN ARRAY old_names LOOP
      UPDATE "BattleLog"
        SET "logText" = regexp_replace("logText",
          '(?<![[:alnum:]])' || regexp_replace(old_name, '([\\.^$*+?()\[\]{}|-])', '\\\1', 'g') || '(?![[:alnum:]])',
          replace(new_name, '\', '\\'), 'g')
        WHERE ("pilotId" = pilot."id" OR "id" = ANY (their_logs)) AND strpos("logText", old_name) > 0;
    END LOOP;

    IF to_regclass('"FleetBattle"') IS NOT NULL THEN
      EXECUTE 'UPDATE "FleetBattle" SET "attackerName" = $1 WHERE "attackerId" = $2 AND "attackerName" = ANY ($3)'
        USING new_name, pilot."id", old_names;
      EXECUTE 'UPDATE "FleetBattle" SET "defenderName" = $1 WHERE "defenderId" = $2 AND "defenderName" = ANY ($3)'
        USING new_name, pilot."id", old_names;
    END IF;
  END LOOP;
  RAISE NOTICE 'Account names changed: %', renamed;
END $$;

-- Check: if any count is not 0, this stops with an error and nothing is changed.
DO $$
DECLARE
  left_over record;
BEGIN
  SELECT
  COUNT(*) FILTER (WHERE p."id" IS NOT NULL AND p."appearanceNeedsSetup"
    AND (p."callsign" !~ '^Pilot-[0-9]{6}$' OR u."name" IS DISTINCT FROM p."callsign")) AS a_unfinished,
  COUNT(*) FILTER (WHERE p."id" IS NULL AND u."name" !~ '^Pilot-[0-9]{6}$')             AS b_no_pilot,
  COUNT(*) FILTER (WHERE NOT p."appearanceNeedsSetup"
    AND u."name" IS DISTINCT FROM p."callsign")                                         AS c_old_account_name
  INTO left_over
FROM "User" u
LEFT JOIN "PilotState" p ON p."userId" = u."id"
WHERE u."hashedPassword" IS NULL;
  IF left_over.a_unfinished + left_over.b_no_pilot + left_over.c_old_account_name > 0 THEN
    RAISE EXCEPTION 'Names left over: % unfinished, % without a pilot, % old account names. Nothing was changed.',
      left_over.a_unfinished, left_over.b_no_pilot, left_over.c_old_account_name;
  END IF;
END $$;

COMMIT;
