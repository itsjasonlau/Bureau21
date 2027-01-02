/** Which pilot is shown and how it is painted. */
import * as THREE from "three";
import { defaultStarterCharacter, starterCharacters } from "@/lib/starter-characters";
import { joinPilot } from "./pilot-join";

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

/** Swaps the detailed pilot for the joined one and back. */
export class PilotLook {
  private readonly parts: THREE.SkinnedMesh[] = [];
  private readonly tools: THREE.Object3D[] = [];
  private joined: THREE.SkinnedMesh | null = null;
  private isPlain = false;

  constructor(scene: THREE.Object3D) {
    scene.traverse((o) => {
      if (o.name.startsWith("tool-") && !(o instanceof THREE.Mesh)) this.tools.push(o);
      if (o instanceof THREE.SkinnedMesh) this.parts.push(o);
    });
  }

  set(isPlain: boolean): void {
    if (isPlain === this.isPlain || this.parts.length === 0) return;
    this.isPlain = isPlain;
    if (!this.joined) {
      this.joined = joinPilot(this.parts, addRimLight);
      this.parts[0].parent?.add(this.joined);
    }
    this.joined.visible = isPlain;
    this.parts.forEach((p) => { p.visible = !isPlain; });
  }

  /** Skips tools that are too small to see. */
  hideTucked(): void { for (const t of this.tools) t.visible = t.scale.x > TUCKED_AWAY; }
}
