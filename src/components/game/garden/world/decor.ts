/** Decorations for the preview only. They live in memory, are never sent anywhere and are gone after a reload. */
import * as THREE from "three";
import { BED_SIZE, CAMERA_YAW, type Point } from "@/lib/garden/layout";
import { ball, block, box, cylinder, finish, leaf, merge, pose, tube } from "./geo";
import { createMaterial } from "./materials";
import type { GardenWorld } from "./world";

export type DecorKind = "bench" | "lantern" | "pond" | "stamp" | "arch" | "fan";

const IVORY = "#ece7da";
const RED = "#b5473a";
const WOOD = "#b9793f";
const STEEL = "#6f7f88";
const LAMP = { color: "#ffc766", glow: 1 };
const TEAL = { color: "#5ff3e4", glow: 1 };
const LIFT = 0.14;
const EDGE_ROOM = 1.3;
const POP_SECONDS = 0.35;

const MODELS: Record<DecorKind, { size: number; build: () => THREE.BufferGeometry }> = {
  bench: { size: 1.1, build: () => merge([
    ...[0, 1, 2].map((i) => box(1.9, 0.08, 0.18, { color: WOOD }).translate(0, 0.52, -0.2 + i * 0.21)),
    ...[0, 1].map((i) => box(1.9, 0.18, 0.06, { color: WOOD }).translate(0, 0.82 + i * 0.24, -0.34)),
    ...[-0.8, 0.8].map((x) => block(0.14, 0.52, 0.6, 0.04, { color: RED }).translate(x, 0, 0)),
  ]) },
  lantern: { size: 0.6, build: () => merge([
    cylinder(0.3, 0.36, 0.18, { color: STEEL }, 10).translate(0, 0.09, 0), cylinder(0.06, 0.08, 1.9, { color: RED }, 8).translate(0, 1.1, 0),
    ball(0.28, LAMP, 1).translate(0, 2.2, 0), finish(new THREE.ConeGeometry(0.42, 0.28, 10), { color: IVORY }).translate(0, 2.5, 0),
  ]) },
  pond: { size: 1.5, build: () => merge([
    finish(new THREE.CylinderGeometry(1.3, 1.3, 0.08, 24), { color: "#58cfe6", glow: 0.35 }).translate(0, 0.06, 0),
    ...Array.from({ length: 13 }, (_, i) => pose(finish(new THREE.DodecahedronGeometry(0.24), { color: i % 2 ? "#b9bcb6" : "#969b9d" }), { at: [Math.cos(i * 0.483) * 1.38, 0.08, Math.sin(i * 0.483) * 1.38], scale: [1.1, 0.75, 1] })),
    ...[[0.4, 0.3], [-0.5, -0.2], [0.1, -0.6]].map(([x, z]) => cylinder(0.24, 0.24, 0.03, { color: "#3fa35c" }, 10).translate(x, 0.12, z)), ball(0.13, { color: "#ffb0d0", glow: 0.5 }, 1).translate(0.4, 0.2, 0.3),
  ]) },
  // A monument to the form that made this garden possible.
  stamp: { size: 1.0, build: () => merge([
    block(1.5, 0.4, 1.5, 0.08, { color: "#d9c9a3" }), block(1.05, 0.34, 1.05, 0.06, { color: RED }).translate(0, 0.42, 0),
    cylinder(0.16, 0.3, 0.8, { color: WOOD }, 12).translate(0, 1.15, 0), ball(0.36, { color: WOOD }, 2).translate(0, 1.75, 0), box(0.7, 0.14, 0.04, TEAL).translate(0, 0.2, 0.76),
  ]) },
  arch: { size: 1.2, build: () => merge([
    tube([[-1, 0, 0], [-1, 1.7, 0], [0, 2.6, 0], [1, 1.7, 0], [1, 0, 0]], 0.1, { color: IVORY }, 20, 6),
    ...Array.from({ length: 24 }, (_, i) => {
      const a = (i / 23) * Math.PI;
      return pose(leaf({ length: 0.5, width: 0.26, rise: 0.4, bend: 0.8, base: "#2f8a4f", tip: i % 3 ? "#a8e05f" : "#ff9ab8", segments: 3, sway: 0.05 }), { at: [-Math.cos(a) * 1.02, 0.75 + Math.sin(a) * 1.8, 0], turn: [0, i * 1.9, 0] });
    }),
  ]) },
  fan: { size: 0.8, build: () => merge([
    cylinder(0.1, 0.26, 1.9, { color: IVORY }, 8).translate(0, 0.95, 0), ball(0.16, LAMP, 1).translate(0, 1.95, 0.14),
    ...Array.from({ length: 5 }, (_, i) => pose(box(0.26, 0.85, 0.05, { color: i % 2 ? IVORY : RED }).translate(0, 0.52, 0), { at: [0, 1.95, 0.1], turn: [0, 0.3, i * 1.257] })),
  ]) },
};

interface Placed extends Point { mesh: THREE.Mesh; size: number; age: number }

export class DecorLayer {
  private readonly group = new THREE.Group();
  private readonly material = createMaterial({ doubleSided: true });
  private placed: Placed[] = [];
  private frame = 0;

  constructor(private readonly world: GardenWorld, private readonly wake: () => void) { world.show(world.homeId); world.addExtra(this.group); }

  /** False when something is in the way. */
  place(kind: DecorKind, at: Point): boolean {
    const { size, build } = MODELS[kind];
    const dome = this.world.shownDomes().find((d) => !this.world.isForSale(d.propertyId) && Math.hypot(d.x - at.x, d.z - at.z) < d.radius - EDGE_ROOM - size * 0.4);
    const half = BED_SIZE / 2 + size * 0.7;
    const isBlocked = !dome || dome.beds.some((b) => Math.abs(b.x - at.x) < half && Math.abs(b.z - at.z) < half)
      || this.placed.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < p.size + size)
      || this.world.landmarks.some((l) => Math.hypot(l.x - at.x, l.z - at.z) < l.radius + size);
    if (isBlocked) return false;
    const mesh = new THREE.Mesh(build(), this.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(at.x, LIFT, at.z);
    mesh.rotation.y = CAMERA_YAW;
    this.group.add(mesh);
    this.placed = [...this.placed, { ...at, mesh, size, age: 0 }];
    this.grow();
    return true;
  }

  private grow(): void {
    let last = performance.now();
    cancelAnimationFrame(this.frame);
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      for (const p of this.placed) {
        p.age = Math.min(POP_SECONDS, p.age + dt);
        const t = p.age / POP_SECONDS;
        p.mesh.scale.setScalar(Math.max(0.01, t < 1 ? t * (1.7 - 0.7 * t) : 1));
      }
      this.world.refreshShadows();
      this.wake();
      if (this.placed.some((p) => p.age < POP_SECONDS)) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  clear(): void {
    this.placed.forEach((p) => { this.group.remove(p.mesh); p.mesh.geometry.dispose(); });
    this.placed = [];
    this.world.refreshShadows();
    this.wake();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.clear();
    this.world.removeExtra(this.group);
    this.material.dispose();
  }
}
