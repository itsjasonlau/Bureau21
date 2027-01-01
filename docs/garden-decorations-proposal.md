# Proposal: decorating and moving beds

**Not built.** Nothing in this file exists in the game or the database. To see the idea, open `/garden?preview=decorate`. The preview is marked as an idea, sends nothing to the server and forgets everything on reload.

## What a player would do

1. Tap a worn red toolbox beside the path. The garden switches to arranging: the camera lifts a little and the grass shows where things fit.
2. Pick a bench, lantern, pond, vine arch, windmill or the statue of a stamp, and tap the grass.
3. Drag a bed to a new place. Its crop keeps growing and keeps its timer.
4. Tap the toolbox again to finish.

## Rules to keep

- Decorations change looks only. No growth, yield or price effect, so nobody has to buy one.
- Paid for with credits at a fixed, shown price. No random boxes, no limited time offers.
- Anything can be put away for free and brought back. Nothing wears out.
- Every dome has a fixed number of places, so the scene stays quick to draw. Suggested: 12.

## What it would need

| Need | Suggestion |
|---|---|
| Storage | One optional `layout` object in the existing `HydroponicsData.gameState` JSON, so no migration: `{ decor: [{ kind, propertyId, x, z, turn }], beds: { [plotId]: { x, z } } }` |
| Save checker | `server-sanitize.ts` drops fields it does not know. It must learn `layout` first, with limits on count, kind and position |
| Actions | `placeDecor`, `removeDecor`, `moveBed` in `server-actions.ts`, each checked on the server: owned dome, free spot, enough credits |
| Scene | `layout.ts` reads bed places from the save when present; `path.ts` already finds its way from the bed list, but assumes straight rows and would need a small grid search |

Storing it in the same JSON means old saves keep working and a rollback only hides the decorations.

## Open question for the owner

Should friends be able to visit and see the garden? That is the strongest reason to decorate, but it needs a public read of another player's garden and its own privacy and safety review.
