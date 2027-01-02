/** Parts of every dome that are drawn in one go: glass, sign boards, lamp light and, from far away, whole domes. */
import * as THREE from "three";
import type { DomeView } from "./domes";
import { lampMaterial } from "./fittings";
import { merge } from "./geo";
import { Glass } from "./glass";

type Shared = "signs" | "light" | "alive" | "cold";

export class Together {
  readonly group = new THREE.Group();
  private readonly glass = new Glass();
  private readonly light = lampMaterial();
  private readonly meshes = new Map<Shared, THREE.Mesh>();
  private made: Partial<Record<Shared, string>> = {};

  constructor(private readonly materials: { signs: THREE.Material; alive: THREE.Material; cold: THREE.Material }) {
    this.glass.mesh.matrixAutoUpdate = false;
    this.group.matrixAutoUpdate = false;
    this.group.add(this.glass.mesh);
  }

  /** Call when domes or their equipment change. */
  sync(views: readonly DomeView[]): void {
    this.glass.sync(views);
    this.build("signs", this.materials.signs, views, (v) => v.face);
    const light = this.build("light", this.light, views, (v) => v.light);
    if (light) light.renderOrder = 4;
  }

  /** The glow on a dome that is waking up. */
  flash(views: readonly DomeView[]): void { this.glass.flash(views); }

  /** Shows every dome as one model, or puts the separate ones back. */
  showFar(isShown: boolean, views: readonly DomeView[]): void {
    for (const mode of ["alive", "cold"] as const) {
      const mesh = isShown ? this.build(mode, this.materials[mode], views.filter((v) => v.mode === mode), (v) => v.far) : this.meshes.get(mode);
      if (!mesh) continue;
      mesh.visible = isShown;
      mesh.castShadow = mode === "alive";
      mesh.receiveShadow = true;
    }
  }

  private build(key: Shared, material: THREE.Material, views: readonly DomeView[], part: (view: DomeView) => THREE.BufferGeometry | null): THREE.Mesh | undefined {
    const parts = views.flatMap((v) => { const geo = part(v); return geo ? [{ geo, dome: v.dome }] : []; });
    const name = parts.map((p) => p.geo.uuid).join();
    const old = this.meshes.get(key);
    if (this.made[key] === name) return old;
    this.made = { ...this.made, [key]: name };
    if (old) { this.group.remove(old); old.geometry.dispose(); this.meshes.delete(key); }
    if (parts.length === 0) return undefined;
    const mesh = new THREE.Mesh(merge(parts.map(({ geo, dome }) => geo.clone().translate(dome.x, 0, dome.z))), material);
    mesh.matrixAutoUpdate = false;
    this.meshes.set(key, mesh);
    this.group.add(mesh);
    return mesh;
  }

  dispose(): void {
    this.meshes.forEach((m) => m.geometry.dispose());
    this.light.dispose();
    this.glass.dispose();
  }
}
