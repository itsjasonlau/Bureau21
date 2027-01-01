# Deploying stage 1

Merging to main deploys. Pick a quiet hour: crash and blackjack rounds live in
server memory, so a bet in play at that moment is lost.

## Before merging

1. Make a Neon backup branch of production.
2. Run `docs/sql/add-player-reports.sql` on production. It only adds the
   `PlayerReport` table and is safe to repeat. The current live code ignores it.

## After merging

1. Check `/api/health`, sign in, and open Station, Hydroponics, Outer Ring and Town Hall.
2. Open `/primaris/casino`: it must go to `/station`.
3. Report a test message and close it at `/admin/reports`. Nobody is alerted
   about new reports, so an admin must check this page.

## Undoing it

Quick posts sent to someone who blocked the sender are stored with an id that
starts with `withheld-`. The old code does not know that and would show them to
the person who blocked. Immediately after rolling back the code, run:

```sql
-- Preview first
SELECT COUNT(*) FROM "QuickPost" WHERE id LIKE 'withheld-%';
DELETE FROM "QuickPost" WHERE id LIKE 'withheld-%';
```

Run it just before the rollback as well, so none are waiting when the old code
returns. Leave the `PlayerReport` table in place: it holds the reports.
