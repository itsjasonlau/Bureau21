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

## Letting the light pulse

The cracks, the heart and the glowing gear use the materials `skin-<slug>`, `glow-<slug>` and `gear-<slug>`. glTF movements cannot change a material in three.js, so the pulse is a few lines in the scene. Read the starting value once and multiply it:

```ts
const lights: { m: THREE.MeshStandardMaterial; base: number }[] = [];
root.getObjectByName(slug)!.traverse((o) => {
  const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
  if (m && /^(skin|glow|gear)-/.test(m.name) && !lights.some((l) => l.m === m)) lights.push({ m, base: m.emissiveIntensity });
});
// every frame, t in seconds; skip it when the player prefers reduced motion
for (const { m, base } of lights) m.emissiveIntensity = base * (0.9 + 0.2 * Math.sin(t * 2.2));
```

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

## Worn equipment

`wear-trainee-vest` is one worked example: the Trainee Vest from `public/equipment/armor`, on the same skeleton, 520 triangles, and it fits every version. The icons in `public/equipment` are flat drawings, so each item has to be modelled before it can be worn. Armour that follows the torso needs one new shape each. Weapons need one shape each, hung on `handR`, plus new movements to hold them.

## Pictures

`{slug}-portrait.webp` (512 x 512, head and shoulders, cut straight at the bottom edge) and `{slug}-full.webp` (800 x 1200, standing) sit beside the model. Both are transparent and were rendered from a finer version of the same sculpt with our own path tracer.

## How it was made

Each part is a distance field written in JavaScript, turned into a mesh, simplified, and painted by position on the body. Movements are written as targets for hands, feet and hips and solved to joint rotations. No outside models, textures or generators were used. The source is kept outside the repo with the other art sources.

## Pictures on the web pages

Pages outside the 3D world use the two pictures of each pilot, never the model: `{slug}-full.webp` (standing, 800 x 1200) and `{slug}-portrait.webp` (head and shoulders, 512 square). Use the parts in `src/components/game/pilot/`, not the files directly:

| Part | For |
|---|---|
| `PilotFigure` | the pilot standing, on any coloured ground |
| `PilotAvatar` | a small portrait beside a name in a list |
| `PilotHero` | character sheet and public profile |
| `PilotPicker` | choosing one of the seven |
| `PilotVersus` | two pilots at the end of a fight |

All of them accept a missing or unknown slug and then show the first pilot. A new character needs both pictures and a `look` line in `src/lib/starter-characters.ts`, which is its alt text: say what the picture shows, not what the pilot can do.
