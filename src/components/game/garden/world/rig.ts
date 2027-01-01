/** The fixed angle camera: drag to pan, pinch or wheel to zoom, and smooth moves between places. */
import * as THREE from "three";
import { CAMERA_YAW, type Bounds, type DomeSpot, type Point } from "@/lib/garden/layout";

const PITCH = THREE.MathUtils.degToRad(43);
const FOV = 26;
const MIN_DISTANCE = 17;
const MAX_DISTANCE = 300;
const GLIDE_DECAY = 5;
const SETTLE = 9;
const LEAN_IN = 0.13;

interface Move { from: [number, number, number]; to: [number, number, number]; age: number; seconds: number }

export class Rig {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 4, 700);
  x = 0;
  z = 0;
  distance = 40;
  private wanted = 40;
  private glide = { x: 0, z: 0 };
  private held = false;
  /** 0 to 1: leans in while the pilot works, without moving where the player put the camera. */
  lean = 0;
  private leaned = 0;
  private move: Move | null = null;
  private bounds: Bounds = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
  maxDistance = 120;
  private readonly ray = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  setBounds(bounds: Bounds): void {
    this.bounds = bounds;
    const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
    this.maxDistance = THREE.MathUtils.clamp(span * 1.9 / Math.min(1, this.camera.aspect + 0.25), 62, MAX_DISTANCE);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  get moving(): boolean {
    return this.held || this.move !== null || Math.abs(this.lean - this.leaned) > 0.01 || Math.abs(this.wanted - this.distance) > 0.02 || Math.hypot(this.glide.x, this.glide.z) > 0.05;
  }

  /** Distance and centre that show one dome well on this screen. */
  framing(dome: DomeSpot, room = 1): { x: number; z: number; distance: number } {
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const tall = this.camera.aspect < 0.9;
    const across = dome.radius * (tall ? 0.56 : 1.16) * room;
    const upright = dome.radius * (tall ? 0.72 : 0.74) * room;
    const distance = Math.max(MIN_DISTANCE, across / (half * this.camera.aspect), upright / half);
    // Look a little past the middle, so the glass and the sky above it stay in frame.
    const ahead = (tall ? 0.8 : 1.3) + (dome.tier > 1 ? dome.radius * 0.13 : 0);
    return { x: dome.x - Math.sin(CAMERA_YAW) * ahead, z: dome.z - Math.cos(CAMERA_YAW) * ahead, distance };
  }

  place(x: number, z: number, distance: number): void {
    Object.assign(this, { x, z, distance, wanted: distance, move: null });
    this.apply();
  }

  glideTo(x: number, z: number, distance: number, seconds: number): void {
    this.glide = { x: 0, z: 0 };
    if (seconds <= 0) { this.place(x, z, distance); return; }
    this.move = { from: [this.x, this.z, this.distance], to: [x, z, distance], age: 0, seconds };
  }

  hold(): void { this.held = true; this.move = null; this.glide = { x: 0, z: 0 }; }
  release(vx: number, vz: number): void { this.held = false; this.glide = { x: vx, z: vz }; }

  pan(dx: number, dz: number): void {
    this.x = THREE.MathUtils.clamp(this.x + dx, this.bounds.minX, this.bounds.maxX);
    this.z = THREE.MathUtils.clamp(this.z + dz, this.bounds.minZ, this.bounds.maxZ);
    this.apply();
  }

  /** Zooms by `factor`, keeping `anchor` under the finger. */
  zoom(factor: number, anchor: Point | null, now = false): void {
    this.move = null;
    const next = THREE.MathUtils.clamp(this.wanted * factor, MIN_DISTANCE, this.maxDistance);
    if (anchor) {
      const k = 1 - next / this.wanted;
      this.pan((anchor.x - this.x) * k, (anchor.z - this.z) * k);
    }
    this.wanted = next;
    if (now) { this.distance = next; this.apply(); }
  }

  update(dt: number): void {
    this.leaned += ((this.held ? 0 : this.lean) - this.leaned) * Math.min(1, dt * 2.6);
    if (this.move) {
      const m = this.move;
      m.age += dt;
      const t = Math.min(1, m.age / m.seconds);
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const [x, z, d] = m.from.map((v, i) => v + (m.to[i] - v) * e);
      Object.assign(this, { x, z, distance: d, wanted: d });
      if (t >= 1) this.move = null;
    } else {
      this.distance += (this.wanted - this.distance) * Math.min(1, dt * SETTLE);
      if (!this.held && (this.glide.x || this.glide.z)) {
        this.pan(this.glide.x * dt, this.glide.z * dt);
        const keep = Math.exp(-GLIDE_DECAY * dt);
        this.glide = Math.hypot(this.glide.x, this.glide.z) < 0.05 ? { x: 0, z: 0 } : { x: this.glide.x * keep, z: this.glide.z * keep };
      }
    }
    this.apply();
  }

  private apply(): void {
    const distance = this.distance * (1 - LEAN_IN * this.leaned);
    const flat = Math.cos(PITCH) * distance;
    this.camera.position.set(this.x + Math.sin(CAMERA_YAW) * flat, Math.sin(PITCH) * distance, this.z + Math.cos(CAMERA_YAW) * flat);
    this.camera.lookAt(this.x, 0, this.z);
    this.camera.updateMatrixWorld();
  }

  /** Point at height `y` under a screen position given in -1 to 1. */
  groundAt(nx: number, ny: number, y = 0): Point | null {
    this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    this.ground.constant = -y;
    const hit = this.ray.ray.intersectPlane(this.ground, new THREE.Vector3());
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  /** Nearest upright object under a screen position. */
  hits(nx: number, ny: number, at: Point, height: number, radius: number): number | null {
    this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const centre = new THREE.Vector3(at.x, height / 2, at.z);
    const d = this.ray.ray.distanceToPoint(centre);
    return d < Math.max(radius, height / 2) ? d : null;
  }
}
