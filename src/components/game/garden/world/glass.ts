/** The dome glass: thin ribs and a sheen, clear towards the camera and brighter at the far side. */
import * as THREE from "three";

const VERTEX = /* glsl */ `
varying vec3 vLocal;
varying vec3 vN;
varying vec3 vEye;
void main() {
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vEye = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vN;
varying vec3 vEye;
uniform float uRibs;
uniform float uCold;
uniform float uFlash;

float line(float v, float width) {
  float d = abs(fract(v - 0.5) - 0.5);
  float w = fwidth(v);
  return 1.0 - smoothstep(width, width + w * 1.4, d);
}

void main() {
  vec3 dir = normalize(vLocal);
  float around = atan(dir.z, dir.x) / 6.28318 * uRibs;
  float up = asin(clamp(dir.y, 0.0, 1.0)) / 1.5708;
  float crown = smoothstep(0.93, 0.86, up);
  float ribs = max(line(around, 0.016) * crown, line(up * 4.0, 0.012) * step(0.04, up));
  float facing = abs(dot(normalize(vN), vEye));
  float rim = pow(1.0 - facing, 3.0);
  float near = gl_FrontFacing ? 1.0 : 0.0;
  float sheen = smoothstep(0.965, 1.0, dot(dir, normalize(vec3(-0.5, 0.75, -0.42))));
  vec3 tint = mix(vec3(0.55, 0.95, 1.0), vec3(0.28, 0.48, 0.75), uCold);
  float alpha = ribs * mix(0.62, 0.17, near) + rim * 0.5 + sheen * 0.3 * near + 0.03;
  alpha *= mix(1.0, 0.75, uCold);
  gl_FragColor = vec4(tint + vec3(0.9, 0.7, 0.4) * ribs * uFlash, min(alpha + uFlash * (ribs * 0.6 + 0.12), 1.0));
  #include <colorspace_fragment>
}
`;

/** Glass height as a share of the dome radius. */
export const GLASS_RISE = 0.66;
const shape = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2);

export function disposeGlass(): void { shape.dispose(); }

export function createGlass(radius: number, cold: boolean): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uRibs: { value: Math.round(radius * 1.8) }, uCold: { value: cold ? 1 : 0 }, uFlash: { value: 0 } },
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.scale.set(radius * 0.985, radius * GLASS_RISE, radius * 0.985);
  mesh.position.y = 0.35;
  mesh.renderOrder = 5;
  return mesh;
}
