# Deploying stage 2 (fleets)

Merging to main deploys. Order matters: the tables come first.

1. Make a Neon backup branch of production.
2. Run `docs/sql/add-player-reports.sql` if it has not been run yet, then `docs/sql/add-fleets.sql`.
   Both only add tables. If the fleet script stops on a lock timeout, nothing changed: run it again.
3. Merge. Without the tables the new pages say "not open yet" and the rest of the game works as before.
4. Check `/api/health`, then `/station/shipyard` and `/war` signed in.

To undo, roll back the code only. Leave the tables: they hold players' ships.
