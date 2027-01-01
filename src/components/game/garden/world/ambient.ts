/** The air inside a dome: pollen, petals, leaves or snow by season, and glow moths over sunlit beds. */
import * as THREE from "three";
import type { DomeSpot } from "@/lib/garden/layout";
import { rng } from "./geo";
import { shared } from "./materials";
import { GLASS_RISE } from "./glass";

export interface SeasonLook {
  /** Multiplies the grass and shrubs of sunlit domes. */
  tint: readonly [number, number, number];
  flowers: string;
  flake: string;
  /** Units a second. Negative rises. */
  fall: number;
  size: number;
}

export const SEASON_LOOKS: Readonly<Record<string, SeasonLook>> = {
  spring: { tint: [1.02, 1.04, 0.96], flowers: "#ff9ec4", flake: "#ffc2da", fall: 0.35, size: 0.13 },
  summer: { tint: [1.12, 1.06, 0.72], flowers: "#ffd23f", flake: "#ffe9a0", fall: -0.12, size: 0.09 },
  autumn: { tint: [1.5, 0.86, 0.42], flowers: "#ff8a3c", flake: "#ff9d4a", fall: 0.55, size: 0.17 },
  winter: { tint: [1.0, 1.12, 1.3], flowers: "#cfeaff", flake: "#ffffff", fall: 0.5, size: 0.12 },
};
export const LAMP_LOOK: SeasonLook = { tint: [1, 1, 1], flowers: "#fff0b0", flake: "#b8ffe0", fall: -0.08, size: 0.08 };

const MOTH_SIZE = 0.42;

const VERTEX = /* glsl */ `
attribute vec3 aSeed; uniform float uTime, uPixels, uFall, uTop, uRadius, uSize; varying float vA;
void main() {
  float y = mod(aSeed.y * uTop - uTime * uFall * (0.7 + aSeed.z * 0.6), uTop);
  float r = uRadius * sqrt(aSeed.x) * sqrt(max(0.05, 1.0 - pow(y / uTop, 2.0)));
  float a = aSeed.z * 6.283 + sin(uTime * 0.13 + aSeed.y * 9.0) * 0.25;
  vec3 p = vec3(cos(a) * r + sin(uTime * 0.7 + aSeed.z * 30.0) * 0.25, y + 0.3, sin(a) * r + cos(uTime * 0.6 + aSeed.x * 30.0) * 0.25);
  vA = smoothstep(0.0, 0.6, y) * smoothstep(uTop, uTop * 0.8, y) * (0.55 + 0.45 * sin(uTime * 1.5 + aSeed.z * 50.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, uPixels * uSize / -mv.z);
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 uColor; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uColor, smoothstep(1.0, 0.3, d) * vA * 0.85);
#include <colorspace_fragment>
}`;

export function air(dome: DomeSpot, look: SeasonLook, pixels: { value: number }): THREE.Points {
  const random = rng(dome.tier * 53);
  const count = Math.round(dome.radius * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(Array.from({ length: count * 3 }, random)), 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), dome.radius);
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    uniforms: {
      uTime: shared.uTime, uPixels: pixels, uFall: { value: look.fall }, uTop: { value: dome.radius * GLASS_RISE * 0.85 },
      uRadius: { value: dome.radius - 1.2 }, uSize: { value: look.size }, uColor: { value: new THREE.Color(look.flake) },
    },
  }));
  points.renderOrder = 6;
  return points;
}

/** Two glowing wings per moth, flapping and wandering in the vertex shader. */
export function moths(dome: DomeSpot): THREE.Mesh {
  const random = rng(dome.tier * 17 + 3);
  const count = 4 + Math.round(dome.beds.length * 0.3);
  const position: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < count; i++) {
    const s = [random(), random(), random()];
    for (const side of [-1, 1]) {
      for (const [x, z] of [[0, -0.12], [0.3, -0.2], [0.24, 0.17], [0, -0.12], [0.24, 0.17], [0, 0.1]]) {
        position.push(x * side * MOTH_SIZE, 0, z * MOTH_SIZE);
        seed.push(...s);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), dome.radius);
  return new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uRadius: { value: dome.walkRadius } },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed; uniform float uTime, uRadius; varying float vTip;
      void main() {
        float t = uTime * (0.22 + aSeed.x * 0.16) + aSeed.y * 40.0;
        vec3 c = vec3(sin(t * 1.3 + aSeed.z * 9.0) * uRadius * 0.85, 1.9 + sin(t * 2.7) * 0.5, sin(t * 0.9 + aSeed.x * 12.0) * uRadius * 0.85);
        float flap = sin(uTime * 15.0 + aSeed.y * 20.0) * 0.9;
        float side = sign(position.x); float w = abs(position.x);
        vec3 p = vec3(side * w * cos(flap), w * sin(flap), position.z);
        float turn = t * 1.3; p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;
        vTip = w * 5.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(c + p, 1.0);
      }`,
    fragmentShader: "varying float vTip; void main(){ gl_FragColor = vec4(mix(vec3(1.0,0.97,0.75), vec3(0.45,0.95,1.0), vTip), 0.92); }",
  }));
}
