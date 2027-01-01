# Pilot model

`public/game/world/pilots/pilot.glb` holds all seven pilots on one skeleton, with six movements. It is made entirely in code.

## Loading

The file uses `EXT_meshopt_compression` and `EXT_texture_webp`, so the loader needs the meshopt decoder that ships with three.js. No Draco or KTX2.

```ts
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/game/world/pilots/pilot.glb");
```

For several pilots in one scene, copy with `SkeletonUtils.clone`, not `Object3D.clone`.

## Choosing a version

**Everything is visible when the file loads.** Each version is a group named exactly like its slug in `src/lib/starter-characters.ts`. Show one and hide the rest. Nothing else has to change, because each group already has its own materials.

```ts
const SLUGS = ["base-red", "base-green", "base-onyx", "base-orange", "base-purple", "base-white", "base-yellow"];

function choosePilot(root: THREE.Object3D, slug: string) {
  for (const s of SLUGS) root.getObjectByName(s)!.visible = s === slug;
  root.getObjectByName("wear-trainee-vest")!.visible = false;
}
```

The seven differ in looks only. They have the same height, skeleton, movements and footprint.

## Size and direction

About 1.6 units to the top of the head, feet at the origin, facing +Z, left hand on +X. Crests and the halo reach higher. Set `frustumCulled = false` on the meshes, or give them a generous bounding sphere, because the movements leave the resting bounds.

## Movements

| Clip | Seconds | Play as |
|---|---|---|
| `idle` | 5.0 | loop |
| `walk` | 0.8 | loop, in place |
| `plant` | 3.6 | once |
| `water` | 3.4 | once |
| `harvest` | 3.3 | once |
| `cheer` | 2.9 | once |

- Walking speed is **1.0 unit per second** at `timeScale` 1. Move the pilot at `timeScale` units per second and the feet do not slide.
- The four single movements start and end in the first pose of `idle`, so a 0.15 to 0.25 second crossfade is enough, and repeating them is clean.
- Plants should stand about 0.35 units in front of the pilot (+Z).
- The watering can, trowel and picked pod are part of the clips. They hang on the right hand as `tool-can`, `tool-trowel` and `tool-pod`, and each clip scales them in and out. To keep one hidden, set `visible = false`.
