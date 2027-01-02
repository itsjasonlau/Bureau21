/** Light for the garden. Shadows are drawn once and kept until something moves, so a still garden pays nothing for them. */
import * as THREE from "three";

const SUN_FROM = new THREE.Vector3(-14, 21, 17);
const MIN_REACH = 15;
const MAX_REACH = 64;
/** How far the picture may move before shadows are drawn again, as a share of the area they cover. */
const ROOM = 0.2;
const ROOM_SLOW = 0.35;

/** Key light, sky fill and strength. Each season has its own hour of the day. */
const MOODS: Readonly<Record<string, readonly [string, string, number]>> = {
  spring: ["#ffd9a0", "#a9dcff", 3.3],
  summer: ["#ffcf7d", "#b4e2ff", 3.6],
  autumn: ["#ffb26b", "#a6c4f5", 3.3],
  winter: ["#ffe6d2", "#9cc8ff", 2.9],
};

export class Sun {
  private readonly sun = new THREE.DirectionalLight("#ffd9a0", 3.3);
  private readonly sky = new THREE.HemisphereLight("#a9dcff", "#47693f", 1.02);
  private renderer: THREE.WebGLRenderer | null = null;
  private reach = 0;
  private isStale = false;
  private age = 0;
  /** Shadows are redrawn at most once in this many frames. */
  every = 1;

  attach(renderer: THREE.WebGLRenderer, scene: THREE.Scene, lowPower: boolean): void {
    this.renderer = renderer;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.intensity = 0.8;
    scene.add(this.sun, this.sun.target, this.sky);
    this.refresh();
  }

  setMood(seasonId: string): void {
    const mood = MOODS[seasonId] ?? MOODS.spring;
    this.sun.color.set(mood[0]);
    this.sky.color.set(mood[1]);
    this.sun.intensity = mood[2];
  }

  refresh(): void { this.isStale = true; }

  /** Called once a frame, just before drawing. */
  settle(): void {
    this.age++;
    if (!this.isStale || this.age < this.every || !this.renderer) return;
    this.renderer.shadowMap.needsUpdate = true;
    this.isStale = false;
    this.age = 0;
  }

  /** Keeps the shadow area over what the camera sees, moving it only when it has to. */
  follow(x: number, z: number, distance: number, aspect: number): void {
    const wanted = THREE.MathUtils.clamp(distance * 0.42 * Math.max(1, aspect * 0.8), MIN_REACH, MAX_REACH);
    const drift = Math.hypot(this.sun.target.position.x - x, this.sun.target.position.z - z);
    if (this.reach > 0 && drift < this.reach * (this.every > 1 ? ROOM_SLOW : ROOM) && wanted < this.reach * 1.02 && wanted > this.reach * 0.55) return;
    this.reach = Math.min(MAX_REACH, wanted * (this.every > 1 ? 1.5 : 1.2));
    this.sun.target.position.set(x, 0, z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN_FROM, 2.2);
    const cam = this.sun.shadow.camera;
    Object.assign(cam, { left: -this.reach, right: this.reach, top: this.reach, bottom: -this.reach, near: 1, far: 130 });
    cam.updateProjectionMatrix();
    this.sun.target.updateMatrixWorld();
    this.refresh();
  }

  dispose(): void { this.sun.dispose(); this.sky.dispose(); }
}
