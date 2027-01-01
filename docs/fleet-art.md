# Fleet art

Images in `public/game/fleet/`: ships, places, the station from above and the sector backdrop. All of it is original. No image generators, downloaded models or outside art were used.

## How it is made
1. Each ship and place is modelled in code with three.js: lofted hulls, armour plates split at random from a fixed seed, machinery, pipes, windows and lamps.
2. A small path tracer (WebGL, using `three-mesh-bvh`) renders it in headless Chrome. Paint chips, rust and grime are computed in the shader, so there are no texture files.
3. A Python step adds glow, tone and a light painterly smoothing, then writes WebP at the best quality that fits the size budget.

Design idea: Bureau ships come from stationery. The Clerk is a pen nib, the Bailiff a riot shield wall, the Inspector a two pronged fork with its lance between the prongs. Pirate ships are the same classes with salvaged paint, missing or broken parts, welded patches and orange drives.

## Files
| Path | Size | Notes |
|---|---|---|
| `ships/{clerk,bailiff,inspector}.webp` and `-pirate.webp` | 1024x640, transparent | The Clerk fills less of its frame on purpose, so it reads as smaller. Do not crop to fit. |
| `ships/*-top.webp` | 256x256, transparent | Nose up. Each fills its own frame, so set the scale in the page: about 26, 44 and 100 px for Clerk, Bailiff and Inspector. |
| `places/*.webp` | 1536x864 | Left third kept dark and calm for text. |
| `ships/*-pirate-top.webp` | 256x256, transparent | Nose up, same scales as the player top views. Broken, lopsided outlines with spikes and bolted on drums, so they differ by shape as well as colour. These additions are not on the pirate hero views. |
| `station-top.webp` | 768x768, transparent | An open, off centre ring with lit districts, a harbour pier and a cargo yard. The teal core is not at the middle of the image: it sits at 54% across and 52% down. Use that point to start map lines. |
| `sector-backdrop.webp` | 2048x1365 | Near black navy, no fixed map positions in it. |

## Making them again
The source is not in this repo. It is in `Bureau21-plan/stage2-art/source` on the owner's PC.

```
npm install
PW=<a package.json whose folder has playwright-core> node render.mjs ship:clerk,ship:clerk:pirate,top:clerk,place:mine 1 400
python export.py <repo>/public/game/fleet
```

Render names: `ship:<class>[:pirate]`, `top:<class>[:pirate]`, `place:mine|dock|relay|refinery|stationTop|backdrop`. The two numbers are scale and samples per pixel. `contact.py` and `mapview.py` build check sheets from the delivered files. `export.py` needs every render present, or the names of the ones to export after the path.
