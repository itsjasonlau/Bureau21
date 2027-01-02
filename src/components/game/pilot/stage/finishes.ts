/** Surfaces of worn gear. The colour comes from the outfit, the shading from the corners of the model. */
import * as THREE from "three";
import type { Finish } from "@/lib/wardrobe/types";
import { addGrain } from "./grain";

const SURFACES: Record<Finish, THREE.MeshPhysicalMaterialParameters> = {
  cloth: { roughness: 0.88, metalness: 0, sheen: 0.6, sheenRoughness: 0.5 },
  leather: { roughness: 0.52, metalness: 0, envMapIntensity: 0.9 },
  matte: { roughness: 0.62, metalness: 0.15 },
  steel: { roughness: 0.3, metalness: 0.92, envMapIntensity: 1.35 },
  chrome: { roughness: 0.07, metalness: 1, envMapIntensity: 1.7 },
  ceramic: { roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2 },
  shell: { roughness: 0.24, metalness: 0.45, iridescence: 0.9, iridescenceIOR: 1.6, clearcoat: 0.7, clearcoatRoughness: 0.15, envMapIntensity: 1.4 },
  void: { roughness: 0.12, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.9 },
};

export function surface(finish: Finish, color: string): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({ ...SURFACES[finish], color, vertexColors: true, name: `worn-${finish}` });
  addGrain(material, finish);
  return material;
}

/** Lamps and cores. Their name makes them pulse with the pilot's own light. */
export function light(color: string, strength = 1.9): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.35), emissive: color, emissiveIntensity: strength, roughness: 0.3, name: "glow-worn" });
}

/** Panels of solid light. */
export function field(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 0.55, roughness: 0.1, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, name: "glow-field",
  });
}
