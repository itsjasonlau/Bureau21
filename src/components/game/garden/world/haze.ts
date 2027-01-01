/** Slanted sunlight and slow low mist inside a dome. A few large soft shapes, so it costs almost nothing. */
import * as THREE from "three";
import { CAMERA_YAW, type DomeSpot } from "@/lib/garden/layout";
import { rng } from "./geo";
import { shared } from "./materials";

const SHAFTS = 4;
const LEAN = 0.62;
const MIST = 9;

function shafts(dome: DomeSpot): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const random = rng(dome.tier * 61);
  const position: number[] = [];
  const shade: number[] = [];
  const high = dome.radius * 0.62;
  for (let i = 0; i < SHAFTS; i++) {
    const along = (i / (SHAFTS - 1) - 0.5) * dome.radius * 1.05 + random() * 0.8;
    const depth = (random() - 0.6) * dome.radius * 0.6;
    const half = 0.5 + random() * 0.75;
    const top = -high * LEAN;
    // Two triangles: narrow at the glass, wider on the grass.
    for (const [x, y, side] of [[-half, 0, 0], [half, 0, 1], [half * 0.7 + top, high, 1], [-half, 0, 0], [half * 0.7 + top, high, 1], [-half * 0.7 + top, high, 0]]) {
      position.push(along + x, y + 0.2, depth);
      shade.push(side, y / high, i);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute("aShade", new THREE.Float32BufferAttribute(shade, 3));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime },
    vertexShader: "attribute vec3 aShade; varying vec3 vShade; void main(){ vShade = aShade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime; varying vec3 vShade; void main(){
      float edge = sin(vShade.x * 3.1416); float fade = smoothstep(0.0, 0.35, vShade.y) * smoothstep(1.0, 0.6, vShade.y);
      float breathe = 0.75 + 0.25 * sin(uTime * 0.35 + vShade.z * 2.1);
      gl_FragColor = vec4(1.0, 0.86, 0.56, edge * edge * fade * breathe * 0.15); }`,
  }));
  mesh.rotation.y = CAMERA_YAW;
  mesh.renderOrder = 4;
  return mesh;
}

function mist(dome: DomeSpot): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const random = rng(dome.tier * 29 + 1);
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 0.34);
  geo.index = quad.index;
  geo.setAttribute("position", quad.attributes.position);
  geo.setAttribute("uv", quad.attributes.uv);
  geo.setAttribute("aPuff", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: MIST }, (_, i) => [(i / MIST) * 6.283, 0.72 + random() * 0.2, 3.5 + random() * 3]).flat()), 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), dome.radius);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uRadius: { value: dome.radius - 1.6 } },
    vertexShader: `attribute vec3 aPuff; uniform float uTime; uniform float uRadius; varying vec2 vAt; varying float vSlow;
      void main(){ vAt = uv; float a = aPuff.x + uTime * 0.02; vSlow = 0.6 + 0.4 * sin(uTime * 0.3 + aPuff.x * 3.0);
      vec4 mv = modelViewMatrix * vec4(cos(a) * uRadius * aPuff.y, 0.55, sin(a) * uRadius * aPuff.y, 1.0);
      mv.xy += position.xy * aPuff.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: "varying vec2 vAt; varying float vSlow; void main(){ float d = length((vAt - 0.5) * 2.0); gl_FragColor = vec4(0.86, 1.0, 0.95, smoothstep(1.0, 0.0, d) * 0.26 * vSlow); }",
  }));
  mesh.renderOrder = 4;
  return mesh;
}

export function haze(dome: DomeSpot): { parts: THREE.Mesh[]; owned: (THREE.BufferGeometry | THREE.Material)[] } {
  const parts = [shafts(dome), mist(dome)];
  return { parts, owned: parts.flatMap((p) => [p.geometry, p.material]) };
}
