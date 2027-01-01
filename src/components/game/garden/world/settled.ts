/** Plants that are just standing there, joined into one model per dome or one for the whole garden. Rebuilt only when one of them changes. */
import * as THREE from "three";
import { createMaterial } from "./materials";
import { pack, type Packed } from "./pack";

export class Settled {
  readonly group = new THREE.Group();
  private readonly material = createMaterial({ doubleSided: true, packed: true });
  private readonly made = new Map<string, { name: string; mesh: THREE.Mesh }>();
  private next = new Map<string, { name: string[]; items: Packed[] }>();

  constructor() { this.group.matrixAutoUpdate = false; }

  /** `name` says what this plant looks like, so a change can be noticed. */
  add(place: string, name: string, items: readonly Packed[]): void {
    const list = this.next.get(place) ?? { name: [], items: [] };
    this.next.set(place, list);
    list.name.push(name);
    list.items.push(...items);
  }

  /** Shows what was added since the last call. Returns true when something was rebuilt. */
  show(): boolean {
    let hasChanged = false;
    for (const [place, old] of this.made) {
      old.mesh.visible = this.next.has(place);
    }
    for (const [place, { name, items }] of this.next) {
      const key = name.join();
      const old = this.made.get(place);
      if (old?.name === key) continue;
      if (old) { this.group.remove(old.mesh); old.mesh.geometry.dispose(); }
      const mesh = new THREE.Mesh(pack(items), this.material);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.made.set(place, { name: key, mesh });
      hasChanged = true;
    }
    this.next = new Map();
    return hasChanged;
  }

  dispose(): void {
    this.made.forEach(({ mesh }) => mesh.geometry.dispose());
    this.material.dispose();
  }
}
