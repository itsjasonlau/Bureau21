/** Glimmerfern, Moonpod and Windreed. Each function models one bed at one growth stage. */
import * as THREE from "three";
import type { GrowthStage } from "@/lib/garden/growth";
import { ball, finish, gradient, leaf, merge, noise, pose, rng, tube } from "../geo";

const TAU = Math.PI * 2;

/** Two seed leaves on a stem: every crop starts as its own colour of this. */
export function sprouts(stem: string, leafColor: string, spots: readonly [number, number][]): THREE.BufferGeometry {
  return merge(spots.flatMap(([x, z], i) => [
    tube([[x, 0, z], [x + 0.03, 0.14, z], [x, 0.26, z]], 0.028, { color: stem, sway: (_x, y) => y * 0.15 }, 4, 5),
    ...[0, Math.PI].map((turn) => pose(
      leaf({ length: 0.27, width: 0.17, rise: 0.7, bend: 0.9, base: stem, tip: leafColor, segments: 4, glowTip: 0.15 }),
      { at: [x, 0.24, z], turn: [0, turn + i * 1.1, 0] })),
  ]));
}

function frond(length: number, rise: number, bend: number, tip: string, ripe: boolean): THREE.BufferGeometry[] {
  const pairs = 9;
  const parts: THREE.BufferGeometry[] = [];
  const spine: [number, number, number][] = [[0, 0, 0]];
  let [x, y] = [0, 0];
  for (let i = 1; i <= pairs; i++) {
    const t = i / pairs;
    const angle = rise - bend * t;
    x += (Math.cos(angle) * length) / pairs;
    y += (Math.sin(angle) * length) / pairs;
    spine.push([x, y, 0]);
    const size = length * 0.36 * Math.sin(Math.PI * (0.22 + t * 0.72));
    for (const side of [-1, 1]) {
      parts.push(pose(
        leaf({ length: size, width: size * 0.42, rise: 0.25, bend: 0.5, base: "#0f8f7c", tip, segments: 2, glowTip: ripe ? 1 : 0.12, sway: 0.03 + t * 0.07 }),
        { at: [x, y, 0], turn: [0, side * (1.25 - t * 0.35), 0] }));
    }
  }
  parts.push(tube(spine, 0.022, { color: "#0b6b62", sway: (px) => px * 0.06 }, 8, 4));
  if (ripe) parts.push(ball(0.085, { color: "#e9ffb0", glow: 1, sway: 0.1 }, 0).translate(x, y - 0.02, 0));
  return parts;
}

export function glimmerfern(stage: GrowthStage): THREE.BufferGeometry {
  if (stage === 0) return sprouts("#2fb59a", "#9df5c6", [[-0.5, 0.3], [0.45, 0.35], [0, -0.4]]);
  const random = rng(11);
  const clumps: [number, number, number][] = stage === 1
    ? [[-0.5, 0.3, 0.55], [0.45, 0.35, 0.5], [0, -0.4, 0.6]]
    : [[-0.42, 0.3, 0.88], [0.45, 0.28, 0.86], [0, -0.42, 1]];
  return merge(clumps.flatMap(([cx, cz, size], c) => {
    const count = stage === 1 ? 5 : 7;
    return Array.from({ length: count }, (_, i) => frond(
      size * (0.85 + random() * 0.25), 1.15 + random() * 0.25, stage === 1 ? 1.1 : 1.55, stage === 3 ? "#a8ffd9" : "#58d9a6", stage === 3)
      .map((g) => pose(g, { at: [cx, 0.02, cz], turn: [0, (i / count) * TAU + c, 0] }))).flat();
  }));
}

const moonSkin = (ripe: boolean) => (x: number, y: number, z: number) => {
  const crater = noise(x * 9 + 3, z * 9 + y * 8);
  const base = new THREE.Color(ripe ? "#fff3cf" : "#b9d9c0");
  return base.lerp(new THREE.Color(ripe ? "#d9b98a" : "#7fb39a"), crater > 0.66 ? 0.75 : crater * 0.25);
};

function moonStalk(height: number, lean: number, pod: number, ripe: boolean): THREE.BufferGeometry[] {
  const tipX = lean;
  const parts = [tube(
    [[0, 0, 0], [lean * 0.15, height * 0.6, 0], [lean * 0.6, height, 0], [tipX, height * 0.86, 0]], 0.035,
    { color: gradient("#1d5f6b", "#4fb3a5", (_x, y) => y), sway: (_x, y) => y * 0.05 }, 9, 5)];
  if (pod <= 0) return parts;
  parts.push(ball(pod, { color: moonSkin(ripe), glow: ripe ? 0.62 : 0.06, sway: height * 0.05 }, 2).translate(tipX, height * 0.86 - pod * 0.8, 0));
  // A dark crescent cap holds each moon.
  parts.push(pose(finish(new THREE.SphereGeometry(pod * 1.08, 12, 5, 0, TAU, 0, Math.PI * 0.32), { color: "#16404f", sway: height * 0.05 }), {
    at: [tipX, height * 0.86 - pod * 0.8, 0], turn: [0, 0, -0.35],
  }));
  return parts;
}

export function moonpod(stage: GrowthStage): THREE.BufferGeometry {
  if (stage === 0) return sprouts("#3b8f9b", "#c9f0e0", [[-0.45, -0.3], [0.45, -0.3], [0, 0.45]]);
  const ripe = stage === 3;
  const pod = [0, 0, 0.19, 0.33][stage];
  const height = [0, 0.55, 0.95, 1.15][stage];
  const spots: [number, number, number][] = [[-0.5, -0.35, 2.7], [0.5, -0.35, 0.4], [0, 0.5, -1.5], [0, -0.05, 1.5]];
  return merge(spots.flatMap(([x, z, turn], i) => [
    ...moonStalk(height * (i === 3 ? 1.3 : 1), 0.34, pod * (i === 3 ? 1.12 : 0.95), ripe),
    ...[0, 1, 2].map((k) => pose(
      leaf({ length: 0.34 + stage * 0.07, width: 0.34 + stage * 0.05, rise: 0.55, bend: 0.8, belly: 0.55, base: "#12505c", tip: "#2f9a97", segments: 4 }),
      { turn: [0, 2 + k * 2.1, 0] })),
  ].map((g) => pose(g, { at: [x, 0, z], turn: [0, turn, 0] }))));
}

export function windreed(stage: GrowthStage): THREE.BufferGeometry {
  if (stage === 0) return sprouts("#7fae4a", "#e6f59a", [[-0.5, 0], [0.5, 0.1], [0, -0.45], [0.05, 0.5]]);
  const random = rng(29);
  const ripe = stage === 3;
  const count = [0, 7, 10, 10][stage];
  const tall = [0, 0.85, 1.55, 1.95][stage];
  return merge(Array.from({ length: count }, (_, i) => {
    const angle = i * 2.4;
    const r = 0.16 + 0.62 * Math.sqrt(i / count);
    const h = tall * (0.78 + random() * 0.32);
    const sway = (y: number) => 0.13 * (y / tall) ** 2;
    const parts = [
      tube([[0, 0, 0], [0.04, h * 0.5, 0], [0.1, h, 0]], 0.026, { color: gradient("#4f8a3a", "#c6dd7a", (_x, y) => y / h), sway: (_x, y) => sway(y) }, 6, 4),
      pose(leaf({ length: h * 0.5, width: 0.1, rise: 1.25, bend: 0.9, base: "#4f8a3a", tip: "#a9d66a", segments: 4 }), { turn: [0, i, 0] }),
    ];
    if (stage >= 2) {
      const blades = 4;
      for (let b = 0; b < blades; b++) {
        // Sails stand around the tip like a pinwheel.
        const sail = leaf({
          length: ripe ? 0.5 : 0.3, width: ripe ? 0.3 : 0.14, rise: 0.15, bend: -0.7, belly: 0.62, segments: 4, fold: 0.3,
          base: ripe ? "#ffcf5c" : "#9fcf72", tip: ripe ? "#ff7fa0" : "#dcef9b", glowTip: ripe ? 0.75 : 0.1, sway: 0,
        });
        const extra = sail.getAttribute("aGlowSway");
        for (let v = 0; v < extra.count; v++) extra.setY(v, sway(h));
        parts.push(pose(sail, { at: [0.1, h - 0.02, 0], turn: [0.25, (b / blades) * TAU, 0.3] }));
      }
    }
    return parts.map((g) => pose(g, { at: [Math.cos(angle) * r, 0, Math.sin(angle) * r], turn: [0, angle * 1.7, 0] }));
  }).flat());
}
