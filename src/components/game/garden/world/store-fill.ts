/** The glowing harvest inside the glass store, rising as it fills. */
import * as THREE from "three";
import type { Point } from "@/lib/garden/layout";

const HEIGHT = 1.5;
const FLOOR = 0.7;

export class StoreFill {
  readonly group = new THREE.Group();
  private readonly heap: THREE.Mesh;
  private readonly glass: THREE.Mesh;
  private level = 0;
  private shown = 0;
  private kick = 0;

  constructor() {
    const shape = new THREE.CylinderGeometry(0.84, 0.84, 1, 20).translate(0, 0.5, 0);
    this.heap = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: "#ffc766" }));
    this.glass = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, HEIGHT, 20, 1, true).translate(0, HEIGHT / 2, 0),
      new THREE.MeshBasicMaterial({ color: "#a8f4ff", transparent: true, opacity: 0.22, depthWrite: false }));
    this.heap.position.y = FLOOR;
    this.glass.position.y = FLOOR;
    this.group.add(this.heap, this.glass);
  }

  place(at: Point): void { this.group.position.set(at.x, 0, at.z); }
  set(level: number): void { this.level = THREE.MathUtils.clamp(level, 0, 1); }
  bump(): void { this.kick = 1; }

  update(dt: number): void {
    this.shown += (this.level - this.shown) * Math.min(1, dt * 5);
    this.kick = Math.max(0, this.kick - dt * 5);
    this.heap.visible = this.shown > 0.002;
    // A little always shows once there is anything inside.
    this.heap.scale.set(1, Math.max(0.05, this.shown) * HEIGHT, 1);
    const puff = 1 + this.kick * 0.07;
    this.group.scale.set(puff, 1, puff);
  }

  dispose(): void {
    for (const m of [this.heap, this.glass]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
