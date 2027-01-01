/** One lit material does almost everything, so the whole garden is a handful of shader programs. */
import * as THREE from "three";

export interface SharedUniforms {
  uTime: { value: number };
  uWind: { value: number };
}

export const shared: SharedUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };

interface MaterialOptions {
  /** Instances carry `iState`: phase, glow strength, brightness, colour shift. */
  instanced?: boolean;
  /** Powered down: cold, blue and dark. */
  cold?: boolean;
  doubleSided?: boolean;
  /** Many plants joined into one model. They sway by where they stand, so they do not all move as one. */
  packed?: boolean;
}

const VERTEX_HEAD = /* glsl */ `
attribute vec2 aGlowSway;
#ifdef GARDEN_INSTANCED
attribute vec4 iState;
#endif
uniform float uTime;
uniform float uWind;
varying float vGlow;
varying float vBright;
varying vec3 vWorldN;
varying vec3 vToEye;
`;

const VERTEX_SWAY = /* glsl */ `
#include <begin_vertex>
float gPhase = 0.0;
float gGlow = 1.0;
vBright = 1.0;
#ifdef GARDEN_INSTANCED
gPhase = iState.x; gGlow = iState.y; vBright = iState.z;
#endif
#ifdef GARDEN_PACKED
gPhase = position.x * 0.9 + position.z * 0.7;
#endif
float gust = sin(uTime * 1.3 + gPhase) + 0.45 * sin(uTime * 2.9 + gPhase * 1.7 + position.y * 2.0);
transformed.x += gust * aGlowSway.y * uWind;
transformed.z += cos(uTime * 1.05 + gPhase * 1.3) * aGlowSway.y * 0.6 * uWind;
vGlow = aGlowSway.x * gGlow;
`;

const VERTEX_VIEW = /* glsl */ `
#include <project_vertex>
vToEye = normalize(-mvPosition.xyz);
vWorldN = normalize(transformedNormal);
`;

const FRAGMENT_HEAD = /* glsl */ `
varying float vGlow;
varying float vBright;
varying vec3 vWorldN;
varying vec3 vToEye;
`;

const FRAGMENT_GLOW = /* glsl */ `
#include <emissivemap_fragment>
float rim = pow(1.0 - abs(dot(normalize(vWorldN), normalize(vToEye))), 2.5);
#ifdef GARDEN_COLD
diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, 0.25) * vec3(0.30, 0.42, 0.62);
totalEmissiveRadiance += vec3(0.10, 0.26, 0.42) * rim * 0.5 + diffuseColor.rgb * vGlow * 0.15;
#else
totalEmissiveRadiance += diffuseColor.rgb * (vGlow * 1.25 + 0.07) + (diffuseColor.rgb * 0.6 + 0.12) * rim * 0.28;
diffuseColor.rgb *= vBright;
#endif
`;

export function createMaterial({ instanced = false, cold = false, doubleSided = false, packed = false }: MaterialOptions = {}): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });
  material.defines = { ...(instanced ? { GARDEN_INSTANCED: "" } : {}), ...(cold ? { GARDEN_COLD: "" } : {}), ...(packed ? { GARDEN_PACKED: "" } : {}) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uWind = shared.uWind;
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader
      .replace("#include <begin_vertex>", VERTEX_SWAY)
      .replace("#include <project_vertex>", VERTEX_VIEW);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader.replace("#include <emissivemap_fragment>", FRAGMENT_GLOW);
  };
  material.customProgramCacheKey = () => `garden-${instanced}-${cold}-${packed}`;
  return material;
}

/** Soft round glow, drawn once and shared by every halo and mote. */
export function glowTexture(): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
      const a = Math.max(0, 1 - d) ** 2.2;
      data.set([255, 255, 255, Math.round(a * 255)], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
