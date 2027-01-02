/** What makes each property its own place: soil and grass colours, plating, and the big thing that stands there. */
import type * as THREE from "three";
import * as grand from "./places/grand";
import * as humble from "./places/humble";

export interface Theme {
  /** Deep, fresh and accent colours of the ground. */
  ground: readonly [string, string, string];
  plates: readonly string[];
  /** Multiplies the wild plants. */
  leaves: readonly [number, number, number];
  /** Stands at the far side, facing the camera. `reach` is how much room it needs. */
  piece: () => THREE.BufferGeometry;
  reach: number;
  /** Replaces the machinery under the deck. */
  under?: (radius: number) => THREE.BufferGeometry;
  /** Official notice by the path. Two short lines. */
  sign: readonly [string, string];
}

const WORN = ["#e8e2d3", "#dcd5c5", "#f0ebdf", "#cfc8b8", "#b5473a", "#e4ddcd"] as const;
const OLD_IRON = ["#cbb9a0", "#a8765a", "#dccfb6", "#8d5f49", "#bda88c"] as const;
const CONCRETE = ["#c9ccc8", "#b6bab8", "#dadbd5", "#a4a9a8", "#b5473a"] as const;
const VAULT = ["#7f8d95", "#96a3a9", "#6b7981", "#e8e2d3", "#b5473a"] as const;
const STONE = ["#d9c9a3", "#c7b58c", "#e6d8b6", "#b8a67e"] as const;
const WHITE = ["#f4f1ea", "#e6e9ea", "#ffffff", "#dfe5e6", "#b5473a"] as const;
const BUREAU = ["#b5473a", "#9c3a30", "#e8e2d3", "#c9543f", "#2e3b44"] as const;

const LUSH = ["#3f9a4c", "#86cf4f", "#4cc796"] as const;
const DRY = ["#7d9a46", "#c4cf63", "#e0b95c"] as const;
const DEEP = ["#1f7f6e", "#3fb58c", "#54e0c8"] as const;

const THEMES: readonly Theme[] = [
  { ground: LUSH, plates: WORN, leaves: [1, 1, 1], piece: humble.waterWorks, reach: 1.5, sign: ["FORM 21 A", "Permission to grow: granted"] },
  { ground: DRY, plates: OLD_IRON, leaves: [1.1, 1, 0.72], piece: humble.brokenGlasshouse, reach: 2.5, sign: ["ABANDONED", "Please stop by often"] },
  { ground: ["#5fa04a", "#a8d257", "#f0c868"], plates: CONCRETE, leaves: [1.12, 1.06, 0.8], piece: humble.waterTower, reach: 1.8, under: humble.building, sign: ["ROOF", "Weight limit: one pilot"] },
  { ground: DEEP, plates: VAULT, leaves: [0.8, 1.05, 1.15], piece: humble.turbine, reach: 2, sign: ["LOWER DECK", "The humming is normal"] },
  { ground: ["#6f9a52", "#a9bf63", "#d79a5c"], plates: WORN, leaves: [1, 1, 0.85], piece: humble.containers, reach: 2.2, sign: ["BAY 5", "Contents: more beds"] },
  { ground: ["#379a58", "#7ed65c", "#5fe0c0"], plates: OLD_IRON, leaves: [0.95, 1.1, 0.9], piece: humble.waterWheel, reach: 2.3, sign: ["NO FISHING", "No fish either"] },
  { ground: DEEP, plates: VAULT, leaves: [0.85, 1, 1.2], piece: humble.vaultDoor, reach: 2.3, sign: ["VAULT 7", "Radishes are classified"] },
  { ground: ["#4c9a3f", "#a5d84f", "#ffd76a"], plates: STONE, leaves: [1.08, 1.08, 0.8], piece: grand.terraces, reach: 2.9, sign: ["TERRACES", "Mind all nine steps"] },
  { ground: ["#3c9a86", "#7fdcb0", "#a8f0ff"], plates: WHITE, leaves: [0.9, 1.05, 1.15], piece: grand.weatherTower, reach: 2.2, sign: ["TODAY", "Rain from 2:00 to 2:04"] },
  { ground: ["#4aa85a", "#a6e46a", "#8ff0d0"], plates: STONE, leaves: [1, 1.1, 1], piece: grand.skyRocks, reach: 2.6, under: grand.islandRock, sign: ["SKY ISLAND", "Do not drop the spoon"] },
  { ground: ["#2f8a9a", "#62c8c0", "#b0a8ff"], plates: WHITE, leaves: [0.8, 0.98, 1.3], piece: grand.podRing, reach: 2.6, sign: ["AG POD", "Up is over there"] },
  { ground: DEEP, plates: VAULT, leaves: [0.85, 1, 1.25], piece: grand.dish, reach: 2.6, sign: ["DEEP RANGE", "We heard you the first time"] },
  { ground: ["#4d8f45", "#9fca58", "#ffcf6a"], plates: STONE, leaves: [1.05, 1.02, 0.78], piece: grand.temple, reach: 3.1, sign: ["TEMPLE", "Built before paperwork"] },
  { ground: ["#2f9a72", "#6fe08a", "#b8ff9a"], plates: WHITE, leaves: [0.9, 1.1, 0.95], piece: grand.farmTower, reach: 2.4, under: humble.building, sign: ["60 FLOORS", "Lift is out of order"] },
  { ground: ["#1f8a7a", "#58d8a0", "#ff9ad0"], plates: BUREAU, leaves: [0.9, 1.08, 1.2], piece: grand.worldTree, reach: 3.2, sign: ["THIS PLACE", "officially does not exist"] },
];

export function themeFor(tier: number): Theme {
  const theme = THEMES[tier - 1];
  if (!theme) throw new Error("No theme for this dome");
  return theme;
}
