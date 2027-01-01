/** The dome glass: thin ribs and a sheen, clear towards the camera and brighter at the far side. */
import * as THREE from "three";
import { CAMERA_YAW, type DomeSpot } from "@/lib/garden/layout";

const VERTEX = /* glsl */ `
varying vec3 vLocal;
varying vec3 vN;
varying vec3 vEye;
attribute vec3 aDome;
varying vec3 vDome;
void main() {
  vLocal = position;
  vDome = aDome;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 size = vec3(length(instanceMatrix[0]), length(instanceMatrix[1]), length(instanceMatrix[2]));
  vN = normalize(normalMatrix * (normal / size));
  vEye = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vN;
varying vec3 vEye;
// Number of ribs, 1 when not bought yet, and how brightly it flashes.
varying vec3 vDome;

float line(float v, float width) {
  float d = abs(fract(v - 0.5) - 0.5);
  float w = fwidth(v);
  return 1.0 - smoothstep(width, width + w * 1.4, d);
}

void main() {
  float ribCount = floor(vDome.x + 0.5);
  float cold = vDome.y;
  float flash = vDome.z;
  vec3 dir = normalize(vLocal);
  float around = atan(dir.z, dir.x) / 6.28318 * ribCount;
  float up = asin(clamp(dir.y, 0.0, 1.0)) / 1.5708;
  float crown = smoothstep(0.93, 0.86, up);
  float ribs = max(line(around, 0.016) * crown, line(up * 4.0, 0.012) * step(0.04, up));
  float facing = abs(dot(normalize(vN), vEye));
  float rim = pow(1.0 - facing, 3.0);
  float near = gl_FrontFacing ? 1.0 : 0.0;
  float sheen = smoothstep(0.965, 1.0, dot(dir, normalize(vec3(-0.5, 0.75, -0.42))));
  vec3 tint = mix(vec3(0.55, 0.95, 1.0), vec3(0.28, 0.48, 0.75), cold);
  float alpha = ribs * mix(0.62, 0.17, near) + rim * 0.5 + sheen * 0.3 * near + 0.03;
  alpha *= mix(1.0, 0.75, cold);
  gl_FragColor = vec4(tint + vec3(0.9, 0.7, 0.4) * ribs * flash, min(alpha + flash * (ribs * 0.6 + 0.12), 1.0));
  #include <colorspace_fragment>
}
`;

/** Glass height as a share of the dome radius. */
export const GLASS_RISE = 0.66;
const MAX_DOMES = 16;

/** What the glass needs to know about a dome. */
export interface Glazed { dome: DomeSpot; mode: "alive" | "cold"; flash: number }

/** Every dome's glass in one draw, sorted from the far side towards the camera, which never turns. */
export class Glass {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DOMES * 3), 3);
  private order: readonly string[] = [];

  constructor() {
    const shape = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    shape.setAttribute("aDome", this.look);
    this.mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }), MAX_DOMES);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  sync(domes: readonly Glazed[]): void {
    const towards = ({ dome }: Glazed) => dome.x * Math.sin(CAMERA_YAW) + dome.z * Math.cos(CAMERA_YAW);
    const sorted = [...domes].sort((a, b) => towards(a) - towards(b)).slice(0, MAX_DOMES);
    this.order = sorted.map((d) => d.dome.propertyId);
    const at = new THREE.Matrix4();
    sorted.forEach(({ dome: { x, z, radius }, mode, flash }, i) => {
      this.mesh.setMatrixAt(i, at.makeScale(radius * 0.985, radius * GLASS_RISE, radius * 0.985).setPosition(x, 0.35, z));
      this.look.setXYZ(i, Math.round(radius * 1.8), mode === "cold" ? 1 : 0, flash);
    });
    this.mesh.count = sorted.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }

  flash(domes: readonly Glazed[]): void {
    for (const d of domes) this.look.setZ(this.order.indexOf(d.dome.propertyId), d.flash);
    this.look.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
