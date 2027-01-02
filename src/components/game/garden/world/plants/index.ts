/** Which model belongs to which crop, and what one picked piece of it looks like. */
import * as THREE from "three";
import { CROPS } from "@/lib/hydroponics/config";
import { STAGE_COUNT, type GrowthStage } from "@/lib/garden/growth";
import { ball, finish, leaf, merge, pose } from "../geo";
import { coilvine, emberbloom, ringmelon, starGem, starheart } from "./large";
import { glimmerfern, moonpod, windreed } from "./small";

interface CropLook {
  build: (stage: GrowthStage) => THREE.BufferGeometry;
  produce: () => THREE.BufferGeometry;
  /** Colour of its light when ripe, and of the sparks when it is picked. */
  light: string;
  /** Height of the ripe plant's middle, for halos and thumbnails. */
  heart: number;
}

const petal = (base: string, tip: string, turn: number) => pose(
  leaf({ length: 0.34, width: 0.2, rise: 0.9, bend: 0.5, base, tip, glowTip: 0.6, segments: 3, sway: 0 }), { turn: [0, turn, 0] });

/** In the same order as CROPS, so no internal crop key has to be repeated here. */
const LOOKS: readonly CropLook[] = [
  { build: glimmerfern, light: "#8dffd2", heart: 0.55, produce: () => merge([petal("#12a088", "#a8ffd9", 0), petal("#12a088", "#a8ffd9", 2.1), petal("#12a088", "#a8ffd9", 4.2), ball(0.1, { color: "#e9ffb0", glow: 1 }, 0)]) },
  { build: moonpod, light: "#ffe9b0", heart: 0.8, produce: () => ball(0.24, { color: "#fff3cf", glow: 0.6 }, 1) },
  { build: windreed, light: "#ffb37a", heart: 1.5, produce: () => merge([0, 1, 2, 3].map((i) => petal("#ffcf5c", "#ff7fa0", i * 1.57))) },
  { build: ringmelon, light: "#ffd37a", heart: 0.55, produce: () => merge([ball(0.2, { color: "#f0703f", glow: 0.25 }, 1), finish(new THREE.TorusGeometry(0.32, 0.035, 4, 16).rotateX(1.2), { color: "#fff0a6", glow: 0.9 })]) },
  { build: coilvine, light: "#ff7fb8", heart: 1.1, produce: () => merge([ball(0.13, { color: "#ff4f95", glow: 0.5 }, 0).translate(-0.1, 0, 0), ball(0.13, { color: "#ff8fc0", glow: 0.5 }, 0).translate(0.1, 0.08, 0)]) },
  { build: emberbloom, light: "#ff9a4a", heart: 1.05, produce: () => merge([0, 1, 2, 3, 4].map((i) => petal("#ffcf5c", "#ff4a2b", i * 1.257))) },
  { build: starheart, light: "#9feaff", heart: 1.5, produce: () => starGem(0.26, { color: "#c9f6ff", glow: 0.9 }) },
];

const INDEX: ReadonlyMap<string, number> = new Map(CROPS.map((c, i) => [c.id, i]));

export function cropIndex(cropId: string): number {
  const index = INDEX.get(cropId);
  if (index === undefined) throw new Error("No model for this crop");
  return index;
}

export function cropLook(cropId: string): CropLook {
  return LOOKS[cropIndex(cropId)];
}

const built = new Map<string, THREE.BufferGeometry>();

/** Models are made the first time they are needed, then kept. */
export function plantGeometry(cropId: string, stage: GrowthStage): THREE.BufferGeometry {
  const key = `${cropIndex(cropId)}:${stage}`;
  const ready = built.get(key) ?? cropLook(cropId).build(stage);
  built.set(key, ready);
  return ready;
}

export function disposePlants(): void {
  built.forEach((g) => g.dispose());
  built.clear();
}

export { STAGE_COUNT };
