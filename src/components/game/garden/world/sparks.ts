/** Short lived things: leaf bursts, sparkles, dust, and the produce that flies to the store. */
import * as THREE from "three";
import { rng } from "./geo";
import { createMaterial } from "./materials";
import { cropLook } from "./plants";

const MAX_SPARKS = 420;
const MAX_FLYERS = 90;
const GRAVITY = 7.5;

interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; drop: number; color: THREE.Color }
interface Flyer { mesh: THREE.Mesh; from: THREE.Vector3; to: () => THREE.Vector3; age: number; life: number; arc: number; spin: number; onLand?: () => void }

export class Sparks {
  readonly group = new THREE.Group();
  private sparks: Spark[] = [];
  private flyers: Flyer[] = [];
  private readonly random = rng(404);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly produce = new Map<string, THREE.BufferGeometry>();
  private readonly material = createMaterial({ doubleSided: true });

  constructor(pixels: { value: number }) {
    for (const [name, size] of [["position", 3], ["aColor", 3], ["aLook", 2]] as const) {
      this.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX_SPARKS * size), size));
    }
    this.points = new THREE.Points(this.geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uPixels: pixels },
      vertexShader: "attribute vec3 aColor; attribute vec2 aLook; uniform float uPixels; varying vec3 vC; varying float vA; void main(){ vC=aColor; vA=aLook.y; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=uPixels*aLook.x/-mv.z; }",
      fragmentShader: "varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=smoothstep(1.0,0.55,d)*vA; if(a<0.01) discard; gl_FragColor=vec4(vC+0.35*(1.0-d),a);\n#include <colorspace_fragment>\n}",
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.group.add(this.points);
  }

  get busy(): boolean { return this.sparks.length > 0 || this.flyers.length > 0; }

  burst(at: THREE.Vector3, colors: readonly string[], count: number, power = 3.2, drop = 1): void {
    const palette = colors.map((c) => new THREE.Color(c));
    for (let i = 0; i < count && this.sparks.length < MAX_SPARKS; i++) {
      const a = this.random() * Math.PI * 2;
      const out = power * (0.35 + this.random() * 0.65);
      this.sparks.push({
        x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * out * 0.75, vz: Math.sin(a) * out * 0.75, vy: out * (0.7 + this.random() * 0.9),
        age: 0, life: 0.45 + this.random() * 0.55, size: 0.1 + this.random() * 0.16, drop, color: palette[i % palette.length],
      });
    }
  }

  /** One falling drop or seed, thrown a little way along `push`. */
  drip(at: THREE.Vector3, push: THREE.Vector3, color: THREE.Color, size: number): void {
    if (this.sparks.length >= MAX_SPARKS) return;
    const loose = () => (this.random() - 0.5) * 0.5;
    this.sparks.push({ x: at.x, y: at.y, z: at.z, vx: push.x + loose(), vy: push.y, vz: push.z + loose(), age: 0, life: 0.5, size, drop: 1, color });
  }

  /** Sends pieces of a crop to the store, one after another. */
  send(cropId: string, from: THREE.Vector3, pieces: number, to: () => THREE.Vector3, onLand: () => void): void {
    const geometry = this.produce.get(cropId) ?? cropLook(cropId).produce();
    this.produce.set(cropId, geometry);
    for (let i = 0; i < pieces; i++) {
      if (this.flyers.length >= MAX_FLYERS) { onLand(); continue; }
      const mesh = new THREE.Mesh(geometry, this.material);
      const start = from.clone().add(new THREE.Vector3((this.random() - 0.5) * 0.9, this.random() * 0.4, (this.random() - 0.5) * 0.9));
      mesh.position.copy(start);
      mesh.renderOrder = 7;
      this.group.add(mesh);
      this.flyers.push({ mesh, from: start, to, age: -i * 0.06, life: 0.72 + this.random() * 0.16, arc: 2.6 + this.random() * 1.6, spin: 5 + this.random() * 5, onLand });
    }
  }

  update(dt: number): void {
    this.sparks = this.sparks.filter((s) => {
      s.age += dt;
      s.vy -= GRAVITY * s.drop * dt;
      s.x += s.vx * dt; s.y = Math.max(0.15, s.y + s.vy * dt); s.z += s.vz * dt;
      return s.age < s.life;
    });
    const [pos, color, look] = ["position", "aColor", "aLook"].map((n) => this.geometry.attributes[n] as THREE.BufferAttribute);
    this.sparks.forEach((s, i) => {
      const left = 1 - s.age / s.life;
      pos.setXYZ(i, s.x, s.y, s.z);
      color.setXYZ(i, s.color.r, s.color.g, s.color.b);
      look.setXY(i, s.size * (0.4 + left * 0.9), Math.min(1, left * 2));
    });
    this.geometry.setDrawRange(0, this.sparks.length);
    this.points.visible = this.sparks.length > 0;
    for (const a of [pos, color, look]) a.needsUpdate = true;

    this.flyers = this.flyers.filter((f) => {
      f.age += dt;
      const t = THREE.MathUtils.clamp(f.age / f.life, 0, 1);
      if (f.age >= f.life) {
        this.group.remove(f.mesh);
        f.onLand?.();
        return false;
      }
      // A hop up first, then a fast pull into the store.
      const pull = t * t * (1.6 - 0.6 * t);
      f.mesh.position.lerpVectors(f.from, f.to(), pull);
      f.mesh.position.y += Math.sin(Math.PI * Math.min(1, t * 1.05)) * f.arc * (1 - t * 0.35);
      f.mesh.rotation.set(t * f.spin, t * f.spin * 0.7, 0);
      const grow = f.age < 0 ? 0 : Math.min(1, t * 6) * (1 - Math.max(0, t - 0.82) * 3.2);
      f.mesh.scale.setScalar(Math.max(0.001, grow * 1.25));
      return true;
    });
  }

  dispose(): void {
    this.geometry.dispose();
    this.points.material.dispose();
    this.produce.forEach((g) => g.dispose());
    this.material.dispose();
  }
}
