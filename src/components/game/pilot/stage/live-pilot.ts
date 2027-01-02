/** One pilot standing on a lit plate, wearing what the player picked. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { getStarterCharacter, starterCharacters } from "@/lib/starter-characters";
import type { Outfit } from "@/lib/wardrobe/types";
import { Dresser, holdOf } from "./dresser";
import { frameFor } from "./framing";
import { ROOM, roomLights } from "./room";
import type { Act, Theatre } from "./theatre";

const FADE_S = 0.28;
const FACING = -0.32;
/** A slow sway, so light travels over the metal while nobody touches it. */
const SWAY = { far: 0.16, pace: 0.55 };
const TURN_EASE = 9;
const PLATE_RADIUS = 0.64;
const FLASH_S = 0.9;
const RING_LIGHT = 1.5;
const CAMERA_TILT = 0.1;

export interface LiveOptions {
  slug: string;
  outfit: Outfit;
  /** No movement, for people who asked for less of it. */
  isStill: boolean;
  isMirrored: boolean;
  onShown: () => void;
  onFail: () => void;
}

export class LivePilot implements Act {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera();
  readonly size = { width: 1, height: 1 };
  readonly context: CanvasRenderingContext2D;
  private readonly root: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips: Map<string, THREE.AnimationClip>;
  private readonly dresser: Dresser;
  private readonly ring: THREE.MeshStandardMaterial;
  private readonly own: { dispose: () => void }[] = [];
  private playing: THREE.AnimationAction | null = null;
  private stance: string;
  private turned = 0;
  private wanted = 0;
  private clock = 0;
  private flash = 0;
  private isTouched = false;
  private isStale = true;
  private isShown = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly theatre: Theatre, private readonly options: LiveOptions) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot draw the pilot.");
    this.context = context;
    const character = getStarterCharacter(options.slug);

    this.root = clone(theatre.pilot.scene);
    for (const c of starterCharacters) if (c.slug !== character.slug) this.root.getObjectByName(c.slug)?.removeFromParent();
    this.root.getObjectByName("wear-trainee-vest")?.removeFromParent();
    this.root.traverse((o) => {
      if (o.name.startsWith("tool-")) o.visible = false;
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
    if (options.isMirrored) this.wanted = this.turned = -2 * FACING;

    this.ring = new THREE.MeshStandardMaterial({ color: "#05080a", emissive: character.glow, emissiveIntensity: RING_LIGHT });
    this.scene.add(this.root, this.plate(), roomLights(character.glow));
    this.scene.environment = theatre.room(character.glow);
    this.scene.environmentIntensity = ROOM.reflections;

    this.clips = new Map([...theatre.pilot.animations, ...theatre.wardrobe.animations].map((c) => [c.name, c]));
    this.mixer = new THREE.AnimationMixer(this.root);
    this.mixer.addEventListener("finished", () => this.play(this.stance));
    this.dresser = new Dresser(this.root, character.slug, theatre.wardrobe.scene);
    this.dresser.wear(options.outfit);
    this.stance = holdOf(options.outfit.weapon);
    this.play(this.stance);
  }

  /** The plate under the boots. */
  private plate(): THREE.Group {
    const steel = new THREE.MeshStandardMaterial({ color: "#1d2428", metalness: 0.9, roughness: 0.28 });
    const disc = new THREE.CylinderGeometry(PLATE_RADIUS, PLATE_RADIUS + 0.03, 0.05, 72);
    const edge = new THREE.TorusGeometry(PLATE_RADIUS, 0.008, 8, 96).rotateX(Math.PI / 2);
    this.own.push(steel, disc, edge, this.ring);
    const top = new THREE.Mesh(disc, steel);
    top.position.y = -0.03;
    top.receiveShadow = true;
    const light = new THREE.Mesh(edge, this.ring);
    light.position.y = -0.004;
    const inner = new THREE.Mesh(new THREE.RingGeometry(PLATE_RADIUS * 0.8, PLATE_RADIUS * 0.81, 96).rotateX(-Math.PI / 2), this.ring);
    inner.position.y = -0.003;
    this.own.push(inner.geometry);
    return new THREE.Group().add(top, light, inner);
  }

  /** Changes clothes. The pilot looks the new piece over unless it is only being put back. */
  wear(outfit: Outfit, isNew: boolean): void {
    this.dresser.wear(outfit);
    this.stance = holdOf(outfit.weapon);
    this.isStale = true;
    if (!isNew || this.options.isStill) { this.play(this.stance); return; }
    this.flash = FLASH_S;
    // A new weapon is shown in its stance at once; clothes get a look over first.
    this.play(this.playing?.getClip().name === this.stance ? "admire" : this.stance);
  }

  cheer(): void { if (!this.options.isStill) this.play("cheer"); }

  turn(by: number): void {
    this.isTouched = true;
    this.wanted += by;
    if (this.options.isStill) this.turned = this.wanted;
    this.isStale = true;
  }

  resize(width: number, height: number, ratio: number): void {
    this.size.width = this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.size.height = this.canvas.height = Math.max(1, Math.round(height * ratio));
    const { lens, distance, middle } = frameFor(width, height);
    this.camera.fov = lens;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.near = 0.5;
    this.camera.far = distance + 8;
    this.camera.position.set(0, middle + Math.sin(CAMERA_TILT) * distance, Math.cos(CAMERA_TILT) * distance);
    this.camera.lookAt(0, middle, 0);
    this.camera.updateProjectionMatrix();
    this.isStale = true;
  }

  private play(name: string): void {
    const clip = this.clips.get(name) ?? this.clips.get("idle");
    if (!clip) return;
    const next = this.mixer.clipAction(clip);
    if (next === this.playing) return;
    const isOnce = name === "admire" || name === "cheer";
    next.reset().setLoop(isOnce ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = isOnce;
    next.play();
    if (this.playing) {
      if (this.options.isStill) this.playing.stop();
      else next.crossFadeFrom(this.playing, FADE_S, false);
    }
    this.playing = next;
  }

  update(dt: number): boolean {
    if (this.options.isStill) {
      if (!this.isStale) return false;
      this.mixer.update(0);
    } else {
      this.clock += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.mixer.update(dt);
      this.turned += (this.wanted - this.turned) * Math.min(1, dt * TURN_EASE);
    }
    const sway = this.isTouched || this.options.isStill ? 0 : Math.sin(this.clock * SWAY.pace) * SWAY.far;
    this.root.rotation.y = FACING + this.turned + sway;
    this.ring.emissiveIntensity = RING_LIGHT * (1 + 3 * (this.flash / FLASH_S) ** 2);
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

  /** The models belong to the theatre and stay. */
  dispose(): void {
    this.leave();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.dresser.strip();
    this.own.forEach((o) => o.dispose());
    this.scene.traverse((o) => {
      if (o instanceof THREE.DirectionalLight) o.dispose();
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    });
  }
}
