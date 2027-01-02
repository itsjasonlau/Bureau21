/** Fine surface detail for worn gear, drawn from the shape at rest so it stays put while the pilot moves. */
import * as THREE from "three";
import type { Finish } from "@/lib/wardrobe/types";

interface Grain {
  /** Marks for each unit of length, across, up and through. Uneven numbers make streaks. */
  scale: [number, number, number];
  /** How far the marks tilt the surface. */
  depth: number;
  /** How much the marks change the shine. */
  wear: number;
  isWoven?: boolean;
}

const GRAIN: Record<Finish, Grain> = {
  cloth: { scale: [210, 210, 210], depth: 0.5, wear: 0.05, isWoven: true },
  leather: { scale: [90, 90, 90], depth: 0.45, wear: 0.2 },
  matte: { scale: [190, 190, 190], depth: 0.06, wear: 0.14 },
  steel: { scale: [16, 260, 16], depth: 0.1, wear: 0.2 },
  chrome: { scale: [11, 150, 11], depth: 0.025, wear: 0.1 },
  ceramic: { scale: [30, 30, 30], depth: 0.02, wear: 0.07 },
  shell: { scale: [34, 34, 34], depth: 0.16, wear: 0.12 },
  void: { scale: [26, 26, 26], depth: 0.03, wear: 0.08 },
};

const NOISE = /* glsl */ `
varying vec3 vRest;
float grainHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grainNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(grainHash(i), grainHash(i + vec3(1, 0, 0)), f.x), mix(grainHash(i + vec3(0, 1, 0)), grainHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(grainHash(i + vec3(0, 0, 1)), grainHash(i + vec3(1, 0, 1)), f.x), mix(grainHash(i + vec3(0, 1, 1)), grainHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float grainHeight(vec3 p) {
#ifdef GRAIN_WOVEN
  vec3 t = p * 3.14159;
  return 0.5 + 0.25 * (sin(t.x + t.z) * sin(t.y)) + 0.25 * grainNoise(p * 0.3);
#else
  return 0.65 * grainNoise(p) + 0.35 * grainNoise(p * 2.3);
#endif
}`;

const number = (n: number) => n.toFixed(4);

/** Adds the grain of a finish to a material. */
export function addGrain(material: THREE.MeshPhysicalMaterial, finish: Finish): void {
  const { scale, depth, wear, isWoven } = GRAIN[finish];
  material.customProgramCacheKey = () => `grain-${finish}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${isWoven ? "#define GRAIN_WOVEN\n" : ""}${NOISE}`)
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `#include <roughnessmap_fragment>
        vec3 grainAt = vRest * vec3(${scale.map(number).join(", ")});
        // Marks finer than a pixel would sparkle, so they fade out with distance.
        float grainSeen = 1.0 - smoothstep(0.35, 1.1, length(fwidth(grainAt)));
        float grainRise = grainHeight(grainAt);
        float grainSmudge = grainNoise(vRest * 9.0);
        roughnessFactor = clamp(roughnessFactor + ${number(wear)} * ((grainRise - 0.5) * grainSeen + (grainSmudge - 0.5)), 0.03, 1.0);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
        vec3 grainX = dFdx(-vViewPosition), grainY = dFdy(-vViewPosition);
        vec3 grainR1 = cross(grainY, normal), grainR2 = cross(normal, grainX);
        float grainDet = dot(grainX, grainR1);
        vec3 grainSlope = sign(grainDet) * (dFdx(grainRise) * grainR1 + dFdy(grainRise) * grainR2);
        normal = normalize(abs(grainDet) * normal - ${number(depth * 0.004)} * grainSeen * grainSlope);`,
      );
  };
}
