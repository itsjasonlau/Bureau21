/** Two pilots fighting on one floor. The fight itself is already decided; this only shows it. */
import * as THREE from "three";
import { blowTiming } from "@/lib/fight/replay";
import type { Outfit } from "@/lib/wardrobe/types";
import { Body } from "./body";
import { HOLOGRAM } from "./finishes";
import { frameFor } from "./framing";
import { Impact } from "./impact";
import { contactShadow, ROOM, roomLights } from "./room";
import type { Act, Theatre } from "./theatre";

export type Corner = "you" | "rival";
export type Blow = "hit" | "crit" | "dodge";

const LUNGE_S = 0.5;
const APART = 0.72;
/** Turned most of the way to the rival, with the face still in view. */
const FACING = 1.05;
const FLOOR_RADIUS = 1.5;
const FLOOR_DEPTH = 0.62;
/** A narrow picture gets a narrower floor, so both ends stay in view. */
const NARROW = { below: 1.35, width: 0.87 };
const CAMERA_TILT = 0.13;
const WIDE = 2.8;
/** Room for the life bars above the heads. */
const TALL = 2.58;
/** Lowers the picture so the boots stand clear of its edge. */
const FLOOR_SHOWN = 0.13;
const CHEST = 1.02;
const LUNGE = 0.46;
const RECOIL = 0.07;
const KNOCK = { hit: 0.1, crit: 0.24, dodge: -0.06 } as const;
const SHAKE = { hit: 0.012, crit: 0.05, dodge: 0 } as const;
const MOVES: Record<string, string> = {
  "hold-low": "fight-swing", "hold-rest": "fight-swing", "hold-staff": "fight-thrust", "fight-ready-gun": "fight-shoot", "hold-fist": "fight-punch", "fight-ready": "fight-punch",
};
/** On the floor a gun points at the rival, and empty hands are up. */
const WAITS: Record<string, string> = { idle: "fight-ready", "hold-port": "fight-ready-gun" };
/** Only the back and head, laid over the stance, so the weapon stays in the hand. */
const UPPER: ReadonlySet<string> = new Set(["spine", "chest", "neck", "head"]);
const CLOSE_IN = { near: 0.87 };

export interface DuelSide { slug: string; outfit: Outfit }
export interface DuelOptions {
  you: DuelSide;
  rival: DuelSide;
  isHologram: boolean;
  isStill: boolean;
  onShown: () => void;
  onFail: () => void;
}

interface Fighter {
  body: Body;
  /** -1 on the left, 1 on the right. */
  side: number;
  lunge: { at: number; length: number; reach: number };
  knock: number;
  shadow: THREE.Mesh;
  overlays: Record<"flinch" | "dodge", THREE.AnimationAction | null>;
}

interface Pending { in: number; by: Corner; blow: Blow; isShot: boolean }

export class Duel implements Act {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera();
  readonly size = { width: 1, height: 1 };
  readonly context: CanvasRenderingContext2D;
  private readonly fighters: Record<Corner, Fighter>;
  private readonly stand: THREE.Group;
  private readonly impact = new Impact();
  private readonly own: { dispose: () => void }[] = [];
  private readonly view = { distance: 6, middle: 0.9 };
  private pending: Pending[] = [];
  private shake = 0;
  private winner: Corner | null = null;
  private closeness = 0;
  private isStale = true;
  private isShown = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly theatre: Theatre, private readonly options: DuelOptions) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot draw the fight.");
    this.context = context;
    this.fighters = { you: this.fighter(options.you, -1, false), rival: this.fighter(options.rival, 1, options.isHologram) };
    this.stand = this.floor();
    this.scene.add(this.stand, roomLights("#bfe9ff", FLOOR_RADIUS + 0.3), this.impact.group);
    this.scene.environment = theatre.room("#bfe9ff");
    this.scene.environmentIntensity = ROOM.reflections;
  }

  private fighter({ slug, outfit }: DuelSide, side: number, isHologram: boolean): Fighter {
    const body = new Body(this.theatre, slug, outfit, this.options.isStill, isHologram);
    body.stance = WAITS[body.stance] ?? body.stance;
    body.play(body.stance);
    body.root.rotation.y = -side * FACING;
    body.root.position.x = side * APART;
    const shadow = contactShadow();
    this.own.push(shadow.geometry, shadow.material as THREE.Material);
    this.scene.add(body.root, shadow);
    return { body, side, shadow, knock: 0, lunge: { at: 1, length: 1, reach: 0 }, overlays: { flinch: this.overlay(body, "fight-flinch"), dodge: this.overlay(body, "fight-dodge") } };
  }

  private overlay(body: Body, name: string): THREE.AnimationAction | null {
    const clip = body.clips.get(name)?.clone();
    if (!clip) return null;
    clip.tracks = clip.tracks.filter((t) => UPPER.has(t.name.split(".")[0]));
    clip.name = `${name}-over`;
    const action = body.mixer.clipAction(THREE.AnimationUtils.makeClipAdditive(clip));
    return action.setLoop(THREE.LoopOnce, 1);
  }

  private floor(): THREE.Group {
    const steel = new THREE.MeshStandardMaterial({ color: "#1a2226", metalness: 0.2, roughness: 0.7 });
    const disc = new THREE.CylinderGeometry(FLOOR_RADIUS, FLOOR_RADIUS + 0.03, 0.05, 96);
    this.own.push(steel, disc);
    const top = new THREE.Mesh(disc, steel);
    top.position.y = -0.03;
    top.receiveShadow = true;
    const group = new THREE.Group().add(top);
    for (const { body, side } of Object.values(this.fighters)) {
      const arc = new THREE.TorusGeometry(FLOOR_RADIUS, 0.009, 8, 96, Math.PI).rotateZ((side * -Math.PI) / 2).rotateX(Math.PI / 2);
      const light = new THREE.MeshStandardMaterial({ color: "#05080a", emissive: side > 0 && this.options.isHologram ? HOLOGRAM : body.glow, emissiveIntensity: 1 });
      this.own.push(arc, light);
      const ring = new THREE.Mesh(arc, light);
      ring.position.y = -0.004;
      group.add(ring);
    }
    group.scale.z = FLOOR_DEPTH;
    return group;
  }

  /** One pilot goes for the other. `beatMs` is the time until the next blow. */
  strike(by: Corner, blow: Blow, beatMs: number): void {
    if (this.options.isStill) return;
    const striker = this.fighters[by];
    const { pace, landsMs } = blowTiming(beatMs);
    const move = MOVES[striker.body.stance];
    const isShot = move === "fight-shoot";
    striker.body.play(move, { fade: 0.06, speed: pace, isForced: true });
    striker.lunge = { at: 0, length: LUNGE_S / pace, reach: isShot ? 0 : LUNGE };
    this.pending.push({ in: landsMs / 1000, by, blow, isShot });
  }

  private land({ by, blow, isShot }: Pending): void {
    const striker = this.fighters[by];
    const target = this.fighters[by === "you" ? "rival" : "you"];
    target.knock += KNOCK[blow] * Math.min(1, Math.max(0.4, this.camera.aspect - 0.6));
    if (isShot) striker.knock += RECOIL;
    this.shake = Math.max(this.shake, SHAKE[blow]);
    target.overlays[blow === "dodge" ? "dodge" : "flinch"]?.reset().setEffectiveWeight(blow === "crit" ? 1.25 : 1).play();
    const from = new THREE.Vector3(striker.side * (APART - 0.42), CHEST + 0.1, 0.12);
    const to = new THREE.Vector3(target.side * (APART - 0.16), CHEST, 0.14);
    if (isShot) this.impact.tracer(from, blow === "dodge" ? to.clone().setX(target.side * 2.4) : to, striker.body.glow);
    if (blow !== "dodge") this.impact.burst(to, striker.body.glow, blow === "crit");
  }

  /** The winner celebrates. The other one goes down, or only lowers the guard when time ran out. */
  finish(winner: Corner, isStanding: boolean): void {
    if (this.winner) return;
    this.winner = winner;
    this.pending = [];
    this.isStale = true;
    const [won, lost] = [this.fighters[winner], this.fighters[winner === "you" ? "rival" : "you"]];
    if (this.options.isStill) {
      if (!isStanding) lost.body.settle("fight-fall");
      return;
    }
    lost.body.play(isStanding ? lost.body.stance : "fight-fall", { fade: 0.1 });
    won.body.play("cheer", { fade: 0.35 });
  }

  /** Both stand ready again. */
  reset(): void {
    this.winner = null;
    this.pending = [];
    this.isStale = true;
    for (const { body } of Object.values(this.fighters)) body.play(body.stance);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size.width = this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.size.height = this.canvas.height = Math.max(1, Math.round(height * ratio));
    const { lens, distance, middle } = frameFor(width, height, WIDE, TALL);
    Object.assign(this.view, { distance, middle: middle - FLOOR_SHOWN });
    this.camera.fov = lens;
    this.camera.aspect = width / Math.max(1, height);
    this.stand.scale.x = this.camera.aspect < NARROW.below ? NARROW.width : 1;
    this.camera.near = 0.5;
    this.camera.far = distance + 8;
    this.isStale = true;
  }

  private aim(): void {
    // A narrow picture has no room to move in without losing the other pilot.
    const close = this.closeness * Math.min(1, Math.max(0, this.camera.aspect - 1.3));
    const lean = this.winner ? this.fighters[this.winner].side * APART * 0.55 * close : 0;
    const distance = this.view.distance * (1 - (1 - CLOSE_IN.near) * close);
    const { middle } = this.view;
    const jolt = () => (Math.random() - 0.5) * 2 * this.shake;
    this.camera.position.set(lean + jolt(), middle + Math.sin(CAMERA_TILT) * distance + jolt(), Math.cos(CAMERA_TILT) * distance);
    this.camera.lookAt(lean, middle, 0);
    this.camera.updateProjectionMatrix();
  }

  private place(fighter: Fighter, dt: number): void {
    const { lunge, body, side } = fighter;
    lunge.at = Math.min(lunge.length, lunge.at + dt);
    const t = lunge.at / lunge.length;
    const forward = lunge.reach * Math.sin(Math.PI * Math.min(1, t ** 0.72));
    fighter.knock *= Math.exp(-dt * 7);
    body.root.position.x = side * (APART - forward + fighter.knock);
    fighter.shadow.position.x = body.root.position.x;
  }

  update(dt: number): boolean {
    const { you, rival } = this.fighters;
    if (this.options.isStill) {
      if (!this.isStale) return false;
      you.body.mixer.update(0);
      rival.body.mixer.update(0);
    } else {
      this.pending = this.pending.map((p) => ({ ...p, in: p.in - dt }));
      const due = this.pending.filter((p) => p.in <= 0);
      this.pending = this.pending.filter((p) => p.in > 0);
      due.forEach((p) => this.land(p));
      for (const fighter of [you, rival]) {
        fighter.body.mixer.update(dt);
        this.place(fighter, dt);
      }
      this.impact.update(dt);
      this.shake *= Math.exp(-dt * 11);
      this.closeness += ((this.winner ? 1 : 0) - this.closeness) * Math.min(1, dt * 2.6);
    }
    this.aim();
    this.isStale = false;
    if (!this.isShown) {
      this.isShown = true;
      this.options.onShown();
    }
    return true;
  }

  fail(): void { this.options.onFail(); }
  enter(): void { this.isStale = true; this.theatre.enter(this); }
  leave(): void { this.theatre.leave(this); }

  dispose(): void {
    this.leave();
    this.impact.dispose();
    for (const { body } of Object.values(this.fighters)) body.dispose();
    this.own.forEach((o) => o.dispose());
    this.scene.traverse((o) => { if (o instanceof THREE.DirectionalLight) o.dispose(); });
  }
}
