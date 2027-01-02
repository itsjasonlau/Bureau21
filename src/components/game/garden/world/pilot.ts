/**
 * The pilot. Uses the animated model when it is there and a plain suited
 * stand-in until then. Jobs are done in order: walk over, plant, next.
 */
import * as THREE from "three";
import { Dresser } from "@/components/game/pilot/stage/dresser";
import { loadModel, loadWardrobe, PILOT_URL } from "@/components/game/pilot/stage/load-model";
import { studioLight } from "@/components/game/pilot/stage/room";
import type { Point } from "@/lib/garden/layout";
import { routeLength, standFor, walkRoute, walkSpeed, type Stand } from "@/lib/garden/path";
import { getStarterCharacter } from "@/lib/starter-characters";
import type { Outfit } from "@/lib/wardrobe/types";
import { ball, block, box, cylinder, finish, merge } from "./geo";
import { createMaterial, shared } from "./materials";
import { PilotLook, addRimLight, choosePilot } from "./pilot-look";

const PLANT_SECONDS = 1.35;
const HURRY_SECONDS = 0.42;
/** The model walks one unit a second at normal speed. Faster than this its legs blur. */
const FASTEST_STEP = 3.4;
const CHEER_SECONDS = 1.9;
const TEND_AFTER_SECONDS = 7;
const TEND_SECONDS = 3.4;
const TURN_SPEED = 12;
const FADE = 0.16;
const GROUND = 0.14;
/** The garden's sun already lights the gear, so the reflected room is turned down. */
const GARDEN_REFLECTION = 0.4;
const WALK_CLIP_SECONDS = 0.8;
/** A little larger than life, so the player can find themselves on a phone. */
const PILOT_SCALE = 1.5;
const GROWS_FROM = 46;
const MOST_GROWN = 1.9;
/** Materials of the cracks, the heart and the lit gear. */
const GLOWING = /^(skin|glow|gear)-/;
export type ClipName = "idle" | "walk" | "plant" | "water" | "harvest" | "cheer";

export interface Job { plotId: string; clip: ClipName; onDone: () => void }
interface Active { job: Job; route: Point[]; speed: number; work: number }

interface Body { root: THREE.Object3D; play: (clip: ClipName, seconds?: number) => void; update: (dt: number) => void; setLook?: (isPlain: boolean) => void; find: (part: string) => THREE.Object3D | undefined; dispose: () => void }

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
    find: () => undefined,
    dispose: () => { root.children.forEach((c) => (c as THREE.Mesh).geometry.dispose()); material.dispose(); },
  };
}

function animated(scene: THREE.Object3D, clips: THREE.AnimationClip[]): Body {
  const look = new PilotLook(scene);
  const mixer = new THREE.AnimationMixer(scene);
  const actions = new Map(clips.map((c) => [c.name, mixer.clipAction(c)]));
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = true;
    o.frustumCulled = false;
    for (const material of [o.material].flat() as THREE.Material[]) addRimLight(material);
  });
  const lights = new Map<THREE.MeshStandardMaterial, number>();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) if (GLOWING.test(m.name)) lights.set(m, m.emissiveIntensity);
  });
  const update = (dt: number) => {
    mixer.update(dt);
    look.hideTucked();
    const beat = 1 + 0.15 * shared.uWind.value * Math.sin(shared.uTime.value * 2.2);
    lights.forEach((base, m) => { m.emissiveIntensity = base * beat; });
  };
  let playing: THREE.AnimationAction | undefined;
  const play = (name: ClipName, seconds?: number) => {
    const next = actions.get(name) ?? actions.get("idle");
    if (!next) return;
    // Work clips are played to fit the job; the walk keeps its feet in step with the ground.
    if (seconds) next.timeScale = next.getClip().duration / seconds;
    if (next === playing) return;
    next.reset().play();
    if (playing) next.crossFadeFrom(playing, FADE, false);
    playing = next;
  };
  play("idle");
  const dispose = () => {
    mixer.stopAllAction();
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const material of [o.material].flat() as THREE.MeshStandardMaterial[]) {
        for (const map of [material.map, material.emissiveMap, material.normalMap, material.roughnessMap]) map?.dispose();
        material.dispose();
      }
    });
  };
  return { root: scene, play, update, setLook: (isPlain) => look.set(isPlain), find: (part) => scene.getObjectByName(part), dispose };
}

/** What leaves the pilot's hands while working. */
export interface Dropping { kind: "water" | "seed"; at: THREE.Vector3; push: THREE.Vector3 }

/** From the handle of the can to its rose, in the size of the model. */
const SPOUT = { ahead: 0.33, up: -0.1 };
const DROPS_A_SECOND = 70;
const SEEDS_A_SECOND = 45;
/** The part of the planting clip where the left hand opens over the soil. */
const SOWING = [0.48, 0.74] as const;
/** Further than this the pilot beams over and walks only the last steps, so the feet never have to slide. */
const LONG_WALK = 17;
const LAST_STEPS = 4;

/** The end of a route, `length` units of it, with the point where it starts. */
function lastSteps(start: Point, route: readonly Point[], length: number): { from: Point; route: Point[] } {
  const points = [start, ...route];
  let left = length;
  for (let i = points.length - 1; i > 0; i--) {
    const [a, b] = [points[i - 1], points[i]];
    const span = Math.hypot(b.x - a.x, b.z - a.z);
    if (span >= left) {
      const t = left / span;
      return { from: { x: b.x + (a.x - b.x) * t, z: b.z + (a.z - b.z) * t }, route: points.slice(i) };
    }
    left -= span;
  }
  return { from: start, route: [...route] };
}

export class Pilot {
  readonly group = new THREE.Group();
  private body: Body = standIn();
  private readonly shade: THREE.Mesh;
  private readonly halo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private jobs: Job[] = [];
  private active: Active | null = null;
  private stand: Stand;
  private cheer = 0;
  private heading = 0.6;
  private rested = 0;
  private isGone = false;
  private dresser: Dresser | null = null;
  private room: THREE.WebGLRenderTarget | null = null;
  /** A growing bed to water while nothing else is going on. It is only for show; the sprinklers do the real work. */
  findThirsty: () => string | null = () => null;

  /** Water or seeds leaving the hands, and a jump across the garden. */
  onDrop: (drop: Dropping) => void = () => undefined;
  onBeam: (from: THREE.Vector3, to: THREE.Vector3) => void = () => undefined;
  private owed = 0;

  constructor(start: Stand, private readonly slug: string, private readonly outfit: Outfit, private readonly renderer: THREE.WebGLRenderer, private readonly onModel: () => void) {
    this.stand = start;
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#10251c", transparent: true, opacity: 0.32, depthWrite: false }));
    this.shade.position.y = 0.03;
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#7dfff0", transparent: true, opacity: 0.85, depthWrite: false }));
    this.halo.position.y = 0.05;
    this.halo.renderOrder = 2;
    this.group.add(this.body.root, this.shade, this.halo);
    this.group.scale.setScalar(PILOT_SCALE);
    this.group.position.set(start.x, GROUND, start.z);
    this.group.rotation.y = this.heading;
  }

  /** Top of the head. */
  get height(): number { return 1.9 * this.group.scale.y; }

  /** Grows a little as the camera pulls back, like a piece on a board. */
  sizeFor(distance: number): void {
    this.group.scale.setScalar(PILOT_SCALE * THREE.MathUtils.clamp(distance / GROWS_FROM, 1, MOST_GROWN));
  }

  /** For slow devices: the whole pilot in one draw. */
  simplify(isPlain: boolean): void { this.body.setLook?.(isPlain); }

  startAt(at: Stand): void {
    this.stand = at;
    this.group.position.set(at.x, GROUND, at.z);
  }

  async loadModel(): Promise<boolean> {
    const [gltf, wardrobe] = await Promise.all([loadModel(PILOT_URL), this.loadClothes()]);
    if (this.isGone) return false;
    choosePilot(gltf.scene, this.slug);
    if (wardrobe) this.dress(gltf.scene, wardrobe);
    this.group.remove(this.body.root);
    this.body.dispose();
    this.body = animated(gltf.scene, gltf.animations);
    this.group.add(this.body.root);
    this.onModel();
    return true;
  }

  /** The pilot works without its gear when that cannot be loaded. */
  private loadClothes(): Promise<THREE.Object3D | null> {
    if (Object.values(this.outfit).every((piece) => piece === null)) return Promise.resolve(null);
    return loadWardrobe().then((gltf) => gltf.scene).catch((error: unknown) => {
      console.error("[garden] gear did not load, the pilot works without it", error);
      return null;
    });
  }

  /** The weapon goes on the back: both hands are needed for the plants. */
  private dress(pilot: THREE.Object3D, wardrobe: THREE.Object3D): void {
    this.room = studioLight(this.renderer, getStarterCharacter(this.slug).glow);
    this.dresser = new Dresser(pilot, this.slug, wardrobe, this.room.texture);
    this.dresser.wear(this.outfit, { stowed: true });
    pilot.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of [o.material].flat()) if (m instanceof THREE.MeshPhysicalMaterial && m.name.startsWith("worn-")) m.envMapIntensity *= GARDEN_REFLECTION;
    });
  }

  get busy(): boolean { return this.active !== null || this.jobs.length > 0 || this.cheer > 0; }
  /** Busy with something the player asked for. */
  get isWorking(): boolean { return this.active !== null && !this.isTending; }
  private get isTending(): boolean { return this.active?.job.clip === "water"; }
  get position(): THREE.Vector3 { return this.group.position; }

  add(job: Job): void {
    if (this.isTending) this.active = null;
    this.jobs.push(job);
  }

  cancel(plotId: string): void {
    this.jobs = this.jobs.filter((j) => j.plotId !== plotId);
    if (this.active?.job.plotId === plotId) this.active = null;
  }

  celebrate(): void { if (!this.busy || this.isTending) { this.active = null; this.cheer = CHEER_SECONDS; } }

  /** Goes to a bed at once without working, as when the player picks by hand. */
  private begin(): void {
    const job = this.jobs.shift();
    if (!job) return;
    const goal = standFor(job.plotId);
    // Where the pilot is now, which may be halfway to somewhere else.
    const here: Stand = { ...this.stand };
    const whole = walkRoute(here, goal);
    const isFar = routeLength(here, whole) > LONG_WALK;
    const { from, route } = isFar ? lastSteps(here, whole, LAST_STEPS) : { from: here, route: whole };
    if (isFar) {
      const left = this.group.position.clone();
      this.group.position.set(from.x, GROUND, from.z);
      this.onBeam(left, this.group.position.clone());
    }
    const wanted = walkSpeed(routeLength(from, route)) * (1.25 + Math.min(1.5, this.jobs.length * 0.25));
    const speed = Math.min(wanted, FASTEST_STEP * this.group.scale.x);
    this.active = { job, route, speed, work: 0 };
    this.stand = goal;
    this.cheer = 0;
  }

  update(dt: number): void {
    if (!this.active) this.begin();
    this.rested = this.busy ? 0 : this.rested + dt;
    if (this.rested > TEND_AFTER_SECONDS) this.tend();
    const { active } = this;
    if (!active) {
      this.cheer = Math.max(0, this.cheer - dt);
      if (this.cheer > 0) this.body.play("cheer", CHEER_SECONDS);
      else this.body.play("idle");
    } else if (active.route.length > 0) {
      this.body.play("walk", WALK_CLIP_SECONDS / (active.speed / this.group.scale.x));
      this.walk(active, dt);
    } else {
      const seconds = this.isTending ? TEND_SECONDS : this.jobs.length > 0 ? HURRY_SECONDS : PLANT_SECONDS;
      this.body.play(active.job.clip, seconds);
      this.heading = Math.PI;
      active.work += dt;
      this.drop(active.job.clip, active.work / seconds, dt);
      if (active.work >= seconds) {
        this.active = null;
        active.job.onDone();
      }
    }
    const turn = Math.atan2(Math.sin(this.heading - this.group.rotation.y), Math.cos(this.heading - this.group.rotation.y));
    this.group.rotation.y += turn * Math.min(1, dt * TURN_SPEED);
    this.body.update(dt);
  }

  /** Lets water out of the tilted can and seeds out of the open hand. */
  private drop(clip: ClipName, done: number, dt: number): void {
    const isWater = clip === "water";
    const hand = this.body.find(isWater ? "tool-can" : "handL");
    if (!hand || (!isWater && clip !== "plant")) return;
    const { elements: m } = hand.matrixWorld;
    const grip = new THREE.Vector3(m[12], m[13], m[14]);
    const up = new THREE.Vector3(m[4], m[5], m[6]);
    const ahead = new THREE.Vector3(m[8], m[9], m[10]);
    const isOpen = isWater ? hand.scale.x > 0.9 && ahead.y < -0.35 * ahead.length() : done > SOWING[0] && done < SOWING[1];
    if (!isOpen) { this.owed = 0; return; }
    this.owed += dt * (isWater ? DROPS_A_SECOND : SEEDS_A_SECOND);
    for (; this.owed >= 1; this.owed--) {
      if (isWater) this.onDrop({ kind: "water", at: grip.clone().addScaledVector(ahead, SPOUT.ahead).addScaledVector(up, SPOUT.up), push: ahead.clone().setY(0).multiplyScalar(1.7).setY(0.9) });
      else this.onDrop({ kind: "seed", at: grip.clone(), push: new THREE.Vector3(0.5, 2.3, -2.6) });
    }
  }

  private tend(): void {
    this.rested = 0;
    const plotId = this.findThirsty();
    if (plotId) this.jobs.push({ plotId, clip: "water", onDone: () => undefined });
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
    this.isGone = true;
    this.dresser?.strip();
    this.room?.dispose();
    this.body.dispose();
    this.shade.geometry.dispose();
    this.halo.geometry.dispose();
    this.halo.material.dispose();
    (this.shade.material as THREE.Material).dispose();
  }
}
