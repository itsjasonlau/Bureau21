import { Prisma } from "@prisma/client";
import { SEASON } from "@/lib/fleet/config";
import { STANDING_KEYS, type StandingBoard, type StandingKey, type StandingsResponse } from "@/lib/fleet/types";
import { prisma } from "@/lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;

interface Score { pilotId: string; value: number }
type Leader = Omit<StandingBoard["top"][number], "isYou"> & { pilotId: string };
interface Board { top: Leader[]; scores: Score[] }

/** The same for every viewer, so it can be cached. Plain JSON. */
export interface Standings { updatedAt: string; boards: Record<StandingKey, Board> }

/** Dates are stored without a time zone, in UTC. A bare parameter would be read in the session's zone. */
const utc = (date: Date) => Prisma.sql`(${date.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;

/** Days of land held since the season began. Two places held for a day count as two. */
const landDays = (now: Date) => Prisma.sql`
  SELECT "pilotId",
    SUM(EXTRACT(EPOCH FROM LEAST(COALESCE("endsAt", ${utc(now)}), ${utc(now)}) - GREATEST("startsAt", ${utc(SEASON.STARTS_AT)})) * 1000) / ${DAY_MS} AS "value"
  FROM "LandTenure"
  WHERE "startsAt" < ${utc(now)} AND ("endsAt" IS NULL OR "endsAt" > ${utc(SEASON.STARTS_AT)})
  GROUP BY "pilotId"`;

/** Battles over land that are big enough to count. */
const COUNTED = Prisma.sql`
  "kind" = 'invasion' AND "happenedAt" >= ${utc(SEASON.STARTS_AT)} AND "attackerTons" >= ${SEASON.MIN_ATTACK_TONS}
  AND "defenderId" IS NOT NULL`;

/** Each opponent counts once a Hong Kong day, for the biggest loss dealt to them. */
const tonsDestroyed = Prisma.sql`
  SELECT "pilotId", SUM("tons") AS "value" FROM (
    SELECT "pilotId", MAX("tons") AS "tons" FROM (
      SELECT "attackerId" AS "pilotId", "defenderId" AS "opponent", "hktDay", "defenderTonsLost" AS "tons"
      FROM "FleetBattle" WHERE ${COUNTED} AND "attackerId" IS NOT NULL
      UNION ALL
      SELECT "defenderId", "attackerId", "hktDay", "attackerTonsLost"
      FROM "FleetBattle" WHERE ${COUNTED} AND "attackerId" IS NOT NULL
    ) AS "fights" GROUP BY "pilotId", "opponent", "hktDay"
  ) AS "daily" GROUP BY "pilotId"`;

/** Each attacker counts once a Hong Kong day. Pirates are one attacker. */
const defencesWon = Prisma.sql`
  SELECT "pilotId", COUNT(*) AS "value" FROM (
    SELECT DISTINCT "defenderId" AS "pilotId", COALESCE("attackerId", 'pirates') AS "opponent", "hktDay"
    FROM "FleetBattle" WHERE ${COUNTED} AND "winner" = 'defender'
  ) AS "won" GROUP BY "pilotId"`;

interface Row { pilotId: string; userId: string; callsign: string; characterSlug: string; value: number }

/** Suspended pilots are left out, as on the main leaderboard. Deleted ones have no pilot row. */
async function readBoard(scores: Prisma.Sql): Promise<Board> {
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT "pilot"."id" AS "pilotId", "pilot"."userId", "pilot"."callsign", "pilot"."characterSlug",
      "score"."value"::float8 AS "value"
    FROM (${scores}) AS "score"
    JOIN "PilotState" AS "pilot" ON "pilot"."id" = "score"."pilotId"
    JOIN "User" AS "user" ON "user"."id" = "pilot"."userId"
    WHERE "score"."value" > 0 AND NOT "user"."suspended"
    ORDER BY "score"."value" DESC, "pilot"."id"`;
  const list = rows.map(({ pilotId, value }) => ({ pilotId, value }));
  return { scores: list, top: rows.slice(0, SEASON.TOP).map((row) => ({ ...row, place: placeOf(list, row.value) })) };
}

/** Equal scores share a place. */
const placeOf = (scores: readonly Score[], value: number): number =>
  scores.findIndex((score) => score.value <= value) + 1;

export async function readStandings(now: Date): Promise<Standings> {
  const queries: Record<StandingKey, Prisma.Sql> = { landDays: landDays(now), tonsDestroyed, defencesWon };
  const boards = await Promise.all(STANDING_KEYS.map(async (key) => [key, await readBoard(queries[key])] as const));
  return { updatedAt: now.toISOString(), boards: Object.fromEntries(boards) as Standings["boards"] };
}

const shown = (value: number) => Math.floor(value * 10) / 10;

function boardFor({ top, scores }: Board, viewerId: string): StandingBoard {
  const own = scores.find((score) => score.pilotId === viewerId);
  return {
    top: top.map(({ pilotId, ...row }) => ({ ...row, value: shown(row.value), isYou: pilotId === viewerId })),
    you: own ? { place: placeOf(scores, own.value), value: shown(own.value) } : { place: null, value: 0 },
  };
}

/** The shared standings as one pilot sees them. */
export function standingsFor({ updatedAt, boards }: Standings, viewerId: string): StandingsResponse {
  return {
    season: { name: SEASON.NAME, startsAt: SEASON.STARTS_AT.toISOString() }, updatedAt,
    boards: {
      landDays: boardFor(boards.landDays, viewerId),
      tonsDestroyed: boardFor(boards.tonsDestroyed, viewerId),
      defencesWon: boardFor(boards.defencesWon, viewerId),
    },
  };
}
