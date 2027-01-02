/** Crates of produce stacked under the store's roof. More of them as it fills up. */
import * as THREE from "three";
import type { Point } from "@/lib/garden/layout";
import { ball, box, merge, rng } from "./geo";
import { createMaterial } from "./materials";

const FLOOR = 0.56;
const LAYER = 0.5;
const SPOTS: readonly (readonly [number, number, number])[] = [
  [0.36, 0, 0.38], [-0.36, 0, 0.38], [0.36, 0, -0.34], [-0.36, 0, -0.34],
  [0.2, 1, 0.3], [-0.44, 1, 0.1], [0.3, 1, -0.38], [-0.02, 2, 0.02],
];
const PRODUCE = ["#ffd27a", "#ff8f5c", "#8ff0c0", "#ffb0cf", "#fff3c4"];

function crate(): THREE.BufferGeometry {
  const random = rng(31);
  const plank = { color: "#b9793f" };
  return merge([
    box(0.62, 0.1, 0.62, { color: "#8a5630" }).translate(0, 0.05, 0),
    ...[-1, 1].flatMap((s) => [box(0.62, 0.28, 0.06, plank).translate(0, 0.2, s * 0.28), box(0.06, 0.28, 0.62, plank).translate(s * 0.28, 0.2, 0)]),
    ...Array.from({ length: 9 }, (_, i) => ball(0.105, { color: PRODUCE[i % PRODUCE.length], glow: 0.35 }, 1)
      .translate(((i % 3) - 1) * 0.16, 0.36 + random() * 0.07, (Math.floor(i / 3) - 1) * 0.16)),
  ]);
}

export class StoreFill {
  readonly group = new THREE.Group();
  private readonly crates: THREE.Mesh[];
  private readonly shape = crate();
  private readonly material = createMaterial();
  private wanted = 0;
  private kick = 0;

  constructor() {
    this.crates = SPOTS.map(([x, layer, z], i) => {
      const mesh = new THREE.Mesh(this.shape, this.material);
      mesh.position.set(x, FLOOR + layer * LAYER, z);
      mesh.rotation.y = (i * 0.7) % 0.5 - 0.2;
      mesh.castShadow = true;
      mesh.scale.setScalar(0.001);
      mesh.visible = false;
      return mesh;
    });
    this.group.add(...this.crates);
  }

  place(at: Point): void { this.group.position.set(at.x, 0, at.z); }
  /** One crate shows as soon as there is anything inside. */
  set(level: number): void { this.wanted = level <= 0 ? 0 : Math.max(1, Math.round(Math.min(1, level) * SPOTS.length)); }
  bump(): void { this.kick = 1; }

  update(dt: number): void {
    this.kick = Math.max(0, this.kick - dt * 5);
    this.crates.forEach((mesh, i) => {
      const goal = i < this.wanted ? 1 + this.kick * 0.14 : 0;
      const size = mesh.scale.x + (goal - mesh.scale.x) * Math.min(1, dt * 9);
      mesh.visible = size > 0.02;
      mesh.scale.setScalar(Math.max(0.001, size));
    });
  }

  dispose(): void {
    this.shape.dispose();
    this.material.dispose();
  }
}
