/** Which pilot is shown and how it is painted. */
import * as THREE from "three";
import { defaultStarterCharacter, starterCharacters } from "@/lib/starter-characters";

/** Parts a few pixels wide that are left out when the pilot is far away on a slow device. */
const TINY_PARTS = /-(eyes|yoke)$/;
/** Tools shrink to nothing while they are not in use. */
const TUCKED_AWAY = 0.05;

/** A cool edge of light, so a dark suit still stands out from dark leaves. */
export function addRimLight(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);
      totalEmissiveRadiance += vec3(0.45, 1.0, 0.94) * edge * 0.4 + diffuseColor.rgb * 0.5;`);
  };
  material.customProgramCacheKey = () => "pilot-rim";
}

/** Keeps the player's own pilot out of the seven in the file. The others were never sent to the graphics chip. */
export function choosePilot(scene: THREE.Object3D, slug: string): void {
  const wanted = scene.getObjectByName(slug) ? slug : defaultStarterCharacter;
  for (const c of starterCharacters) if (c.slug !== wanted) scene.getObjectByName(c.slug)?.removeFromParent();
  scene.getObjectByName("wear-trainee-vest")?.removeFromParent();
}

/** Same colours and pictures, without the surface detail that makes the full material slow. */
function plainCopy(full: THREE.MeshStandardMaterial): THREE.MeshLambertMaterial {
  const plain = new THREE.MeshLambertMaterial({
    map: full.map, color: full.color, vertexColors: full.vertexColors, side: full.side,
    emissive: full.emissive, emissiveMap: full.emissiveMap, emissiveIntensity: full.emissiveIntensity,
  });
  addRimLight(plain);
  return plain;
}

export class PilotLook {
  private readonly parts: { mesh: THREE.Mesh; full: THREE.Material | THREE.Material[]; isTiny: boolean }[] = [];
  private readonly plain = new Map<THREE.Material, THREE.Material>();
  private readonly tools: THREE.Object3D[] = [];
  private isPlain = false;
  private isFar = false;

  constructor(scene: THREE.Object3D) {
    scene.traverse((o) => {
      if (o.name.startsWith("tool-") && !(o instanceof THREE.Mesh)) this.tools.push(o);
      if (o instanceof THREE.Mesh) this.parts.push({ mesh: o, full: o.material as THREE.Material | THREE.Material[], isTiny: TINY_PARTS.test(o.name) });
    });
  }

  set(isPlain: boolean, isFar: boolean): void {
    if (isPlain === this.isPlain && isFar === this.isFar) return;
    Object.assign(this, { isPlain, isFar });
    for (const { mesh, full, isTiny } of this.parts) {
      mesh.visible = !(isFar && isTiny);
      mesh.material = isPlain ? (Array.isArray(full) ? full.map((m) => this.plainOf(m)) : this.plainOf(full)) : full;
    }
  }

  /** Skips tools that are too small to see. */
  hideTucked(): void { for (const t of this.tools) t.visible = t.scale.x > TUCKED_AWAY; }

  private plainOf(full: THREE.Material): THREE.Material {
    const ready = this.plain.get(full) ?? plainCopy(full as THREE.MeshStandardMaterial);
    this.plain.set(full, ready);
    return ready;
  }

  /** Full materials belong to the model and are cleared with it. */
  dispose(): void { this.plain.forEach((m) => m.dispose()); }
}
