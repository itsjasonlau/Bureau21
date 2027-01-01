/**
 * Space outside the glass. The planet, clouds and stars are expensive to work
 * out, so they are painted into one texture when the size changes and after
 * that each frame only shows the picture, shifted a little as the camera moves.
 */
import * as THREE from "three";

const MAX_SIDE = 1600;
/** The picture is a little bigger than the screen, to leave room for the shift. */
const MARGIN = 1.12;
const SHIFT_PER_UNIT = 0.0012;
const MAX_SHIFT = 0.05;

const FULLSCREEN = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }
`;

const PAINT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uAspect;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v; }

vec3 stars(vec2 p) {
  vec3 sum = vec3(0.0);
  for (int layer = 0; layer < 3; layer++) {
    float scale = 26.0 + float(layer) * 30.0;
    vec2 g = p * scale + float(layer) * 17.0;
    vec2 id = floor(g);
    float h = hash(id);
    vec2 at = vec2(hash(id + 7.1), hash(id + 3.3)) * 0.7 + 0.15;
    float d = length(fract(g) - at);
    float size = 0.03 + 0.07 * pow(hash(id + 1.7), 6.0);
    float on = step(0.72, h);
    vec3 tint = mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.86, 0.66), hash(id + 9.9));
    sum += tint * on * smoothstep(size, 0.0, d) * (0.5 + h);
  }
  return sum;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0;
  float wide = clamp((uAspect - 0.5) / 1.1, 0.0, 1.0);
  vec2 centre = mix(vec2(0.3, -1.05), vec2(0.62, -1.6), wide);
  float radius = mix(1.32, 2.08, wide);
  vec2 q = (p - centre) / radius;
  float d = length(q);

  float cloud = fbm(p * 1.3 + 4.0);
  vec3 col = mix(vec3(0.006, 0.014, 0.034), vec3(0.012, 0.075, 0.12), smoothstep(0.35, 0.8, cloud));
  col += vec3(0.16, 0.055, 0.02) * smoothstep(0.5, 0.85, fbm(p * 1.1 - 7.0)) * 0.6;
  col += stars(p) * smoothstep(1.0, 1.06, d);

  float air = exp(-max(d - 1.0, 0.0) * 17.0);
  float sunSide = smoothstep(-0.9, 0.7, dot(normalize(q), normalize(vec2(-0.35, 1.0))));
  col += vec3(0.10, 0.52, 0.95) * air * sunSide * 0.95;

  if (d < 1.0) {
    vec3 n = vec3(q, sqrt(max(0.0, 1.0 - d * d)));
    vec2 m = n.xy / (0.55 + n.z * 0.75) * 2.3;
    float land = smoothstep(0.5, 0.58, fbm(m * 1.15 + 1.3));
    float weather = smoothstep(0.42, 0.86, fbm(m * vec2(1.5, 2.6) + fbm(m * 2.0) * 1.6));
    vec3 ground = mix(vec3(0.012, 0.10, 0.20), vec3(0.03, 0.15, 0.17), land);
    float light = smoothstep(-0.25, 0.95, dot(n, normalize(vec3(-0.35, 0.86, 0.42))));
    vec3 surface = ground * (0.5 + light * 1.5) + vec3(0.42, 0.68, 0.86) * weather * (0.10 + light * 0.72);
    float towns = smoothstep(0.62, 0.9, fbm(m * 9.0)) * land * (1.0 - weather) * smoothstep(0.75, 0.15, light);
    surface += vec3(1.0, 0.55, 0.16) * towns * 1.3;
    float limb = pow(1.0 - n.z, 3.2);
    surface += vec3(0.16, 0.62, 1.0) * limb * sunSide * 1.15;
    col = mix(col, surface, smoothstep(1.0, 0.997, d));
  }
  // Stored ready for the screen, so the dark blues keep their steps in 8 bits.
  gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)) + (hash(vUv * 913.7) - 0.5) / 255.0, 1.0);
}
`;

const SHOW = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uPicture;
uniform vec2 uShift;
void main() { gl_FragColor = texture2D(uPicture, (vUv - 0.5) / ${MARGIN.toFixed(2)} + 0.5 + uShift); }
`;

export class Backdrop {
  readonly mesh: THREE.Mesh;
  private readonly target = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  private readonly paint: THREE.ShaderMaterial;
  private readonly show: THREE.ShaderMaterial;
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private paintedAspect = 0;

  constructor() {
    this.paint = new THREE.ShaderMaterial({ vertexShader: FULLSCREEN, fragmentShader: PAINT, uniforms: { uAspect: { value: 1 } }, depthTest: false, depthWrite: false });
    this.show = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN, fragmentShader: SHOW, depthTest: false, depthWrite: false,
      uniforms: { uPicture: { value: this.target.texture }, uShift: { value: new THREE.Vector2() } },
    });
    this.mesh = new THREE.Mesh(this.quad, this.show);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  repaint(renderer: THREE.WebGLRenderer, width: number, height: number): void {
    const aspect = width / height;
    if (Math.abs(aspect - this.paintedAspect) < 0.01) return;
    this.paintedAspect = aspect;
    const scale = Math.min(MAX_SIDE / Math.max(width, height), 2);
    this.target.setSize(Math.round(width * scale), Math.round(height * scale));
    this.target.texture.colorSpace = THREE.NoColorSpace;
    this.paint.uniforms.uAspect.value = aspect;
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(this.quad, this.paint);
    mesh.frustumCulled = false;
    scene.add(mesh);
    renderer.setRenderTarget(this.target);
    renderer.render(scene, new THREE.Camera());
    renderer.setRenderTarget(null);
  }

  shift(x: number, z: number): void {
    const clamp = (v: number) => THREE.MathUtils.clamp(v * SHIFT_PER_UNIT, -MAX_SHIFT, MAX_SHIFT);
    (this.show.uniforms.uShift.value as THREE.Vector2).set(clamp(x), clamp(-z));
  }

  dispose(): void {
    this.target.dispose();
    this.paint.dispose();
    this.show.dispose();
    this.quad.dispose();
  }
}
