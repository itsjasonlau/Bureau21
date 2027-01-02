# Deploying stage 2 (fleets)

Merging to main deploys. Order matters: the tables come first, and the names come last.

1. Make a Neon backup branch of production.
2. Run `docs/sql/add-player-reports.sql` if it has not been run yet, then `docs/sql/add-fleets.sql`.
   Both only add tables. If the fleet script stops on a lock timeout, nothing changed: run it again.
3. Merge. Without the tables the new pages say "not open yet" and the rest of the game works as before.
4. Check `/api/health`, then `/station/shipyard` and `/war` signed in.
5. Hide real names with `docs/sql/hide-real-names.sql`, before telling anyone about the release.
   It needs the owner's yes, because it renames accounts.
   - Run part 1 (counts only) and show the owner the numbers, including `n_never_asked`.
   - After the yes, run part 2. The check at its end must show three zeros.
   - It comes after the merge because the old version still stores Google names for new accounts.
   - It is safe to run again. If it stops on a lock timeout, nothing changed.

To undo, roll back the code only. Leave the tables: they hold players' ships.
Renamed accounts stay renamed. The old version stores real Google names again, so after the next deploy repeat step 5.
