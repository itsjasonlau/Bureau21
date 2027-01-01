/** Things in the garden you can tap: store, robot dock, lab, notebook, dome tools. */
import * as THREE from "three";
import { MARKET_PAD, direction, screenAngle, type DomeSpot, type Point } from "@/lib/garden/layout";
import { ball, block, box, cylinder, finish, gradient, merge, pose, tube } from "./geo";

export type LandmarkId = "market" | "store" | "crew" | "lab" | "notebook" | "tools";
export interface Landmark extends Point { id: LandmarkId; propertyId: string; label: string; height: number; radius: number }

const WHITE = "#ece7da";
const TEAL = "#5ff3e4";
const COPPER = "#b06a3c";
const RUST = "#b5473a";
const STEEL = "#7c8b92";

const HOME_SPOTS: readonly [LandmarkId, number, string, number][] = [
  ["store", 142, "Store", 2.6], ["crew", 112, "Robots", 2.0], ["lab", 38, "Lab", 2.3], ["notebook", 8, "Notebook", 1.7],
];
const TOOL_ANGLES = [192, 306, 130, 150, 100, 50, 30, 246, 10, 340, 200, 80] as const;
const MIN_TOOL_GAP = (23 * Math.PI) / 180;

const turnGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** `doors` are bridge directions as atan2(z, x). */
export function landmarksFor(dome: DomeSpot, doors: readonly number[]): Landmark[] {
  const at = (degrees: number, r: number): Point => {
    const d = direction(screenAngle(degrees));
    return { x: dome.x + d.x * r, z: dome.z + d.z * r };
  };
  const r = dome.radius - 1.75;
  const home: Landmark[] = dome.tier === 1
    ? HOME_SPOTS.map(([id, angle, label, height]) => ({ id, label, height, propertyId: dome.propertyId, radius: 1.15, ...at(angle, r) }))
    : [];
  const free = TOOL_ANGLES.find((deg) => {
    const p = at(deg, 1);
    const angle = Math.atan2(p.z - dome.z, p.x - dome.x);
    return doors.every((door) => turnGap(angle, door) > MIN_TOOL_GAP);
  }) ?? TOOL_ANGLES[0];
  return [...home, { id: "tools", label: "Dome tools", height: 2.0, propertyId: dome.propertyId, radius: 0.9, ...at(free, dome.radius - 1.35) }];
}

export const MARKET: Landmark = { id: "market", label: "Market shuttle", height: 2.5, propertyId: "p1", radius: 2.4, ...MARKET_PAD };

const MODELS: Record<Exclude<LandmarkId, "market">, () => THREE.BufferGeometry> = {
  store: () => merge([
    cylinder(1.05, 1.15, 0.35, { color: WHITE }, 20).translate(0, 0.3, 0),
    cylinder(0.98, 0.98, 0.12, { color: TEAL, glow: 0.8 }, 20).translate(0, 0.52, 0),
    cylinder(1.0, 1.0, 0.16, { color: WHITE }, 20).translate(0, 2.16, 0),
    finish(new THREE.SphereGeometry(0.98, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), { color: RUST }).translate(0, 2.22, 0),
    ball(0.15, { color: "#ffd27a", glow: 1 }, 0).translate(0, 2.84, 0),
    ...[0, 1, 2, 3].map((i) => box(0.11, 1.6, 0.11, { color: COPPER }).translate(Math.cos(i * 1.571 + 0.78) * 0.94, 1.35, Math.sin(i * 1.571 + 0.78) * 0.94)),
  ]),
  crew: () => merge([
    block(2.0, 0.28, 1.3, 0.12, { color: WHITE }).translate(0, 0.12, 0),
    block(2.0, 1.5, 0.3, 0.12, { color: STEEL }).translate(0, 0.3, -0.5),
    box(1.7, 0.1, 0.5, { color: RUST }).translate(0, 1.86, -0.35),
    ...[-0.6, 0, 0.6].flatMap((x) => [
      cylinder(0.24, 0.28, 0.1, { color: TEAL, glow: 0.9 }, 14).translate(x, 0.46, 0.1),
      box(0.36, 0.5, 0.05, { color: "#ffd27a", glow: 0.55 }).translate(x, 1.15, -0.33),
    ]),
  ]),
  lab: () => {
    const strand = (shift: number): [number, number, number][] =>
      Array.from({ length: 14 }, (_, i) => [Math.cos(i * 0.62 + shift) * 0.3, 1.0 + i * 0.115, Math.sin(i * 0.62 + shift) * 0.3]);
    return merge([
      block(1.9, 0.75, 1.1, 0.12, { color: WHITE }).translate(0, 0.12, 0),
      box(1.96, 0.1, 1.16, { color: COPPER }).translate(0, 0.9, 0),
      tube(strand(0), 0.05, { color: "#7fffd4", glow: 1 }, 30, 5), tube(strand(Math.PI), 0.05, { color: "#ffb26b", glow: 1 }, 30, 5),
      ...Array.from({ length: 6 }, (_, i) => {
        const a = (i * 2 + 1) * 0.62;
        return pose(box(0.56, 0.035, 0.035, { color: "#fff3c4", glow: 0.9 }), { at: [0, 1.0 + (i * 2 + 1) * 0.115, 0], turn: [0, -a, 0] });
      }),
      ...[-0.72, 0.68].flatMap((x, i) => [
        cylinder(0.09, 0.14, 0.34, { color: i ? "#ff8fb0" : "#8fe3ff", glow: 0.5 }, 9).translate(x, 1.12, 0.2),
        cylinder(0.05, 0.05, 0.14, { color: WHITE }, 7).translate(x, 1.34, 0.2),
      ]),
    ]);
  },
  notebook: () => merge([
    cylinder(0.1, 0.16, 1.0, { color: COPPER }, 8).translate(0, 0.6, 0),
    cylinder(0.42, 0.5, 0.18, { color: WHITE }, 14).translate(0, 0.18, 0),
    pose(box(1.16, 0.09, 0.82, { color: RUST }), { at: [0, 1.16, 0], turn: [0, 0.5, 0] }),
    ...[-1, 1].map((s) => pose(box(0.52, 0.07, 0.74, { color: "#fff6dd", glow: 0.35 }), { at: [Math.cos(0.5) * s * 0.27, 1.24, -Math.sin(0.5) * s * 0.27], turn: [0, 0.5, s * 0.14] })),
    ...[0, 1, 2].map((i) => pose(box(0.34, 0.02, 0.035, { color: "#3f9a7c" }), { at: [-0.25 + i * 0.05, 1.3, -0.02 + i * 0.16], turn: [0, 0.5, -0.14] })),
  ]),
  tools: () => merge([
    cylinder(0.5, 0.56, 0.24, { color: WHITE }, 12).translate(0, 0.24, 0),
    cylinder(0.4, 0.4, 0.95, { color: gradient("#2f8fb0", "#7fe3ff", (_x, y) => y + 0.5), glow: 0.3 }, 14).translate(0, 0.82, 0),
    cylinder(0.46, 0.46, 0.12, { color: COPPER }, 14).translate(0, 1.34, 0),
    finish(new THREE.SphereGeometry(0.4, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), { color: WHITE }).translate(0, 1.38, 0),
    finish(new THREE.TorusGeometry(0.17, 0.04, 5, 12), { color: RUST }).translate(0, 0.85, 0.44),
    tube([[0.38, 0.5, 0], [0.62, 0.45, 0], [0.64, 0.16, 0.05]], 0.06, { color: COPPER }, 6, 6),
  ]),
};

const models = new Map<string, THREE.BufferGeometry>();
export function landmarkModel(id: Exclude<LandmarkId, "market">): THREE.BufferGeometry {
  const ready = models.get(id) ?? MODELS[id]();
  models.set(id, ready);
  return ready;
}

export function disposeLandmarks(): void {
  models.forEach((g) => g.dispose());
  models.clear();
}
