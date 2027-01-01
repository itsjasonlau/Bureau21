/**
 * The pilot. Uses the animated model when it is there and a plain suited
 * stand-in until then. Jobs are done in order: walk over, plant, next.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Point } from "@/lib/garden/layout";
import { routeLength, standFor, walkRoute, walkSpeed, type Stand } from "@/lib/garden/path";
import { ball, block, box, cylinder, finish, merge } from "./geo";
import { createMaterial } from "./materials";

const MODEL_URL = "/game/world/pilots/pilot.glb";
const PLANT_SECONDS = 0.62;
const HURRY_SECONDS = 0.3;
const TURN_SPEED = 12;
const FADE = 0.16;
const GROUND = 0.14;
export type ClipName = "idle" | "walk" | "plant" | "water" | "harvest" | "cheer";

export interface Job { plotId: string; clip: ClipName; onDone: () => void }
interface Active { job: Job; route: Point[]; speed: number; work: number }

interface Body { root: THREE.Object3D; play: (clip: ClipName) => void; update: (dt: number) => void; dispose: () => void }

function standIn(): Body {
  const material = createMaterial();
  const root = new THREE.Group();
  const make = (parts: THREE.BufferGeometry[], x: number, y: number) => {
    const mesh = new THREE.Mesh(merge(parts), material);
    mesh.position.set(x, y, 0);
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  };
  const suit = { color: "#f2ecdf" };
  const body = make([
    block(0.5, 0.52, 0.34, 0.11, suit), box(0.52, 0.09, 0.36, { color: "#e0602f" }).translate(0, 0.1, 0),
    block(0.38, 0.46, 0.2, 0.06, { color: "#7c8b92" }).translate(0, 0.06, -0.26), box(0.2, 0.1, 0.04, { color: "#5ff3e4", glow: 1 }).translate(0, 0.34, 0.18),
  ], 0, 0.66);
  const head = make([ball(0.25, suit, 2), finish(new THREE.SphereGeometry(0.2, 14, 9).scale(1, 0.78, 0.7), { color: "#ffb84d", glow: 0.35 }).translate(0, 0.01, 0.1)], 0, 1.4);
  const limb = (length: number, tip: string) => [cylinder(0.085, 0.095, length, suit, 8).translate(0, -length / 2, 0), ball(0.1, { color: tip }, 0).translate(0, -length, 0.02)];
  const arms = [-1, 1].map((s) => make(limb(0.42, "#e0602f"), s * 0.31, 1.12));
  const legs = [-1, 1].map((s) => make(limb(0.56, "#55636b"), s * 0.13, 0.68));
  let clip: ClipName = "idle";
  let t = 0;
  return {
    root,
    play: (next) => { if (next !== clip) { clip = next; t = 0; } },
    update: (dt) => {
      t += dt;
      const stride = clip === "walk" ? Math.sin(t * 11) * 0.75 : 0;
      const reach = clip === "plant" || clip === "harvest" || clip === "water" ? 1 : 0;
      legs.forEach((l, i) => { l.rotation.x = i ? stride : -stride; });
      arms.forEach((a, i) => { a.rotation.x = clip === "cheer" ? -2.7 + Math.sin(t * 12) * 0.25 : reach ? -1.15 + Math.sin(t * 10 + i) * 0.25 : (i ? -stride : stride) * 0.8; });
      body.rotation.x = reach * 0.4;
      head.position.set(0, 1.4 - reach * 0.08, reach * 0.24);
      root.children.forEach((c) => { c.userData.lift ??= c.position.y; });
      body.position.y = 0.66 + (clip === "walk" ? Math.abs(Math.sin(t * 11)) * 0.05 : Math.sin(t * 2) * 0.008);
    },
    dispose: () => { root.children.forEach((c) => (c as THREE.Mesh).geometry.dispose()); material.dispose(); },
  };
}

function animated(scene: THREE.Object3D, clips: THREE.AnimationClip[]): Body {
  const mixer = new THREE.AnimationMixer(scene);
  const actions = new Map(clips.map((c) => [c.name, mixer.clipAction(c)]));
  scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.frustumCulled = false; } });
  let playing: THREE.AnimationAction | undefined;
  const play = (name: ClipName) => {
    const next = actions.get(name) ?? actions.get("idle");
    if (!next || next === playing) return;
    next.reset().play();
    if (playing) next.crossFadeFrom(playing, FADE, false);
    playing = next;
  };
  play("idle");
  return { root: scene, play, update: (dt) => mixer.update(dt), dispose: () => mixer.stopAllAction() };
}

export class Pilot {
  readonly group = new THREE.Group();
  private body: Body = standIn();
  private readonly shade: THREE.Mesh;
  private jobs: Job[] = [];
  private active: Active | null = null;
  private stand: Stand;
  private cheer = 0;
  private heading = 0.6;

  constructor(start: Stand, private readonly onModel: () => void) {
    this.stand = start;
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#10251c", transparent: true, opacity: 0.32, depthWrite: false }));
    this.shade.position.y = 0.03;
    this.group.add(this.body.root, this.shade);
    this.group.position.set(start.x, GROUND, start.z);
    this.group.rotation.y = this.heading;
  }

  async loadModel(): Promise<boolean> {
    const found = await fetch(MODEL_URL, { method: "HEAD" }).then((r) => r.ok).catch(() => false);
    if (!found) return false;
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
    this.group.remove(this.body.root);
    this.body.dispose();
    this.body = animated(gltf.scene, gltf.animations);
    this.group.add(this.body.root);
    this.onModel();
    return true;
  }

  get busy(): boolean { return this.active !== null || this.jobs.length > 0 || this.cheer > 0; }
  get position(): THREE.Vector3 { return this.group.position; }

  add(job: Job): void { this.jobs.push(job); }

  cancel(plotId: string): void {
    this.jobs = this.jobs.filter((j) => j.plotId !== plotId);
    if (this.active?.job.plotId === plotId) this.active = null;
  }

  celebrate(): void { if (!this.busy) this.cheer = 1.3; }

  /** Goes to a bed at once without working, as when the player picks by hand. */
  private begin(): void {
    const job = this.jobs.shift();
    if (!job) return;
    const goal = standFor(job.plotId);
    const here: Stand = { ...this.stand };
    const route = walkRoute(here, goal);
    const speed = walkSpeed(routeLength(here, route)) * (1 + Math.min(1.5, this.jobs.length * 0.25));
    this.active = { job, route, speed, work: 0 };
    this.stand = goal;
    this.cheer = 0;
  }

  update(dt: number): void {
    if (!this.active) this.begin();
    const { active } = this;
    if (!active) {
      this.cheer = Math.max(0, this.cheer - dt);
      this.body.play(this.cheer > 0 ? "cheer" : "idle");
    } else if (active.route.length > 0) {
      this.body.play("walk");
      this.walk(active, dt);
    } else {
      this.body.play(active.job.clip);
      this.heading = Math.PI;
      active.work += dt;
      if (active.work >= (this.jobs.length > 0 ? HURRY_SECONDS : PLANT_SECONDS)) {
        this.active = null;
        active.job.onDone();
      }
    }
    const turn = Math.atan2(Math.sin(this.heading - this.group.rotation.y), Math.cos(this.heading - this.group.rotation.y));
    this.group.rotation.y += turn * Math.min(1, dt * TURN_SPEED);
    this.body.update(dt);
  }

  private walk(active: Active, dt: number): void {
    let left = active.speed * dt;
    const at = this.group.position;
    while (left > 0 && active.route.length > 0) {
      const [next] = active.route;
      const [dx, dz] = [next.x - at.x, next.z - at.z];
      const distance = Math.hypot(dx, dz);
      if (distance > 0.02) this.heading = Math.atan2(dx, dz);
      const step = Math.min(left, distance);
      if (distance > 0) { at.x += (dx / distance) * step; at.z += (dz / distance) * step; }
      left -= step;
      if (step >= distance - 1e-4) active.route.shift();
      if (distance === 0) continue;
    }
  }

  dispose(): void {
    this.body.dispose();
    this.shade.geometry.dispose();
    (this.shade.material as THREE.Material).dispose();
  }
}
