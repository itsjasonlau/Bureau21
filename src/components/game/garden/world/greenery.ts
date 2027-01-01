/** Wild planting between the beds and the glass: grass, flowers, shrubs and puff trees. */
import * as THREE from "three";
import { BED_SIZE, CAMERA_YAW, type DomeSpot, type Point } from "@/lib/garden/layout";
import { ball, cylinder, finish, gradient, leaf, merge, pose, rng, tube } from "./geo";

const TAU = Math.PI * 2;

export type GreenKind = "grass" | "flower" | "puff" | "bush" | "spire" | "rock" | "cap";
export interface Green extends Point { kind: GreenKind; turn: number; scale: number; shade: number }

const MODELS: Record<GreenKind, () => THREE.BufferGeometry> = {
  grass: () => merge(Array.from({ length: 5 }, (_, i) => pose(
    leaf({ length: 0.34 + (i % 3) * 0.08, width: 0.07, rise: 1.2, bend: 0.7, base: "#3f9a4c", tip: "#a5e05f", segments: 2, sway: 0.08 }),
    { turn: [0, i * 1.27, 0], at: [Math.cos(i * 1.27) * 0.05, 0, Math.sin(i * 1.27) * 0.05] }))),
  flower: () => merge([
    tube([[0, 0, 0], [0.02, 0.2, 0], [0, 0.34, 0]], 0.014, { color: "#3f9a4c", sway: (_x, y) => y * 0.15 }, 3, 3),
    ...Array.from({ length: 5 }, (_, i) => pose(
      leaf({ length: 0.13, width: 0.11, rise: 0.35, bend: 0.3, base: "#fff3c4", tip: "#ffffff", segments: 2, glowTip: 0.15, sway: 0.05 }),
      { at: [0, 0.34, 0], turn: [0, i * 1.257, 0] })),
    ball(0.035, { color: "#ffc14d", glow: 0.3, sway: 0.05 }, 0).translate(0, 0.36, 0),
  ]),
  puff: () => {
    const crown = gradient("#1f8f84", "#7ff0b8", (_x, y) => (y - 1.1) / 1.5);
    return merge([
      tube([[0, 0, 0], [0.12, 0.6, 0.05], [-0.04, 1.2, 0], [0.06, 1.7, 0]], 0.12, { color: gradient("#6b4a5a", "#b98a86", (_x, y) => y / 1.6), sway: (_x, y) => y * 0.012 }, 7, 7),
      ball(0.72, { color: crown, sway: 0.03 }, 2).scale(1, 0.82, 1).translate(0.05, 1.95, 0),
      ball(0.46, { color: crown, sway: 0.03 }, 1).translate(-0.58, 1.55, 0.2),
      ball(0.4, { color: crown, sway: 0.03 }, 1).translate(0.52, 1.5, -0.3),
      ...Array.from({ length: 7 }, (_, i) => ball(0.06, { color: "#ffe9a8", glow: 1, sway: 0.03 }, 0).translate(Math.cos(i * 2.4) * 0.62, 1.75 + Math.sin(i * 1.9) * 0.45, Math.sin(i * 2.4) * 0.62)),
    ]);
  },
  bush: () => merge(Array.from({ length: 13 }, (_, i) => pose(
    leaf({ length: 0.75 - (i % 3) * 0.1, width: 0.3, rise: 0.55 + (i % 4) * 0.2, bend: 0.8, base: "#1d7a5f", tip: i % 2 ? "#8ee07f" : "#4fd1a5", segments: 4, sway: 0.05 }),
    { turn: [0, i * 2.4, 0] }))),
  spire: () => merge(Array.from({ length: 5 }, (_, i) => pose(merge([
    cylinder(0.05, 0.09, 1, { color: gradient("#c05a86", "#ffc0a6", (_x, y) => y + 0.5), sway: (_x, y) => (y + 0.5) * 0.05 }, 6).translate(0, 0.5, 0),
    ball(0.1, { color: "#ffd9b0", glow: 0.5, sway: 0.05 }, 0).translate(0, 1.02, 0),
  ]), { at: [Math.cos(i * 2.4) * 0.16 * i * 0.6, 0, Math.sin(i * 2.4) * 0.16 * i * 0.6], scale: [1, 1.15 - i * 0.16, 1] }))),
  rock: () => merge([
    finish(new THREE.DodecahedronGeometry(0.36).scale(1.25, 0.7, 1), { color: gradient("#8a8f96", "#c9cbc4", (_x, y) => y * 2 + 0.5) }).translate(0, 0.14, 0),
    finish(new THREE.DodecahedronGeometry(0.2).scale(1, 0.8, 1.1), { color: "#a9aca8" }).translate(0.42, 0.08, 0.14),
  ]),
  cap: () => merge([[0, 0, 1], [0.24, 0.12, 0.62], [-0.16, 0.22, 0.5]].flatMap(([x, z, s]) => [
    cylinder(0.05 * s, 0.07 * s, 0.34 * s, { color: "#f3ead8" }, 6).translate(x, 0.17 * s, z),
    finish(new THREE.SphereGeometry(0.2 * s, 10, 5, 0, TAU, 0, Math.PI / 2), { color: "#ff8a5c", glow: 0.25 }).translate(x, 0.32 * s, z),
  ])),
};

const models = new Map<GreenKind, THREE.BufferGeometry>();
export function greenModel(kind: GreenKind): THREE.BufferGeometry {
  const ready = models.get(kind) ?? MODELS[kind]();
  models.set(kind, ready);
  return ready;
}

/** Scatter for one dome. Tall things stand at the far side, where they never hide a bed. */
export function scatter(dome: DomeSpot, keepClear: readonly (Point & { radius: number })[], doors: readonly number[]): Green[] {
  const random = rng(dome.tier * 991 + 5);
  const out: Green[] = [];
  const edge = dome.radius - 0.95;
  const half = BED_SIZE / 2 + 0.18;
  const blocked = (x: number, z: number, room: number) => {
    const d = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    return d > edge
      || Math.abs(d - dome.walkRadius) < 0.5 + room
      || dome.beds.some((b) => Math.abs(b.x - dome.x - x) < half + room && Math.abs(b.z - dome.z - z) < half + room)
      || keepClear.some((k) => Math.hypot(k.x - dome.x - x, k.z - dome.z - z) < k.radius + room)
      || (d > dome.walkRadius && doors.some((a) => Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a))) * d < 1.1 + room));
  };
  const towardsCamera = (x: number, z: number) => (x * Math.sin(CAMERA_YAW) + z * Math.cos(CAMERA_YAW)) / dome.radius;
  const patch = (x: number, z: number, shift: number) => {
    const wave = Math.sin(x * 0.9 + shift + dome.tier) + Math.sin(z * 1.1 - shift * 2) + Math.sin((x + z) * 0.6 + shift * 3);
    return THREE.MathUtils.smoothstep(wave, -0.3, 1.3) + 0.04;
  };
  const put = (kind: GreenKind, count: number, room: number, from: number, back: number) => {
    for (let i = 0, tries = 0; i < count && tries < count * 20; tries++) {
      const a = random() * TAU;
      const r = from + (edge - from) * Math.sqrt(random());
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      // Flowers and grass grow in patches, with open lawn between them.
      if (room < 0.1 && random() > patch(x, z, kind === "flower" ? 2.1 : 0)) continue;
      if (blocked(x, z, room) || towardsCamera(x, z) > back) continue;
      if (room > 0.2 && out.some((g) => g.kind !== "grass" && g.kind !== "flower" && Math.hypot(g.x - x, g.z - z) < room * 2.2)) continue;
      out.push({ kind, x, z, turn: random() * TAU, scale: 0.8 + random() * 0.5, shade: random() });
      i++;
    }
  };
  const size = dome.radius;
  put("puff", Math.round(size * 0.75), 0.6, dome.walkRadius, -0.3);
  put("spire", Math.round(size * 0.6), 0.34, dome.walkRadius, 0.1);
  put("bush", Math.round(size * 2.1), 0.42, dome.walkRadius, 0.95);
  put("rock", Math.round(size * 0.6), 0.34, dome.walkRadius, 1);
  put("cap", Math.round(size * 0.8), 0.2, dome.walkRadius, 1);
  put("flower", Math.round(size * size * 1.3), 0.04, 0, 1);
  put("grass", Math.round(size * size * 3.4), 0, 0, 1);
  for (const c of dome.spareCells) out.push({ kind: towardsCamera(c.x - dome.x, c.z - dome.z) > 0 ? "bush" : "puff", x: c.x - dome.x, z: c.z - dome.z, turn: random() * TAU, scale: 1, shade: random() });
  return out;
}

export const GREEN_KINDS = Object.keys(MODELS) as GreenKind[];
export function disposeGreenery(): void {
  models.forEach((g) => g.dispose());
  models.clear();
}
