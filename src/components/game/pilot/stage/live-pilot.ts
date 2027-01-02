/** One pilot standing on a lit plate, wearing what the player picked. */
import * as THREE from "three";
import type { Outfit } from "@/lib/wardrobe/types";
import { Body } from "./body";
import { frameFor } from "./framing";
import { contactShadow, ROOM, roomLights } from "./room";
import type { Act, Theatre } from "./theatre";

const FACING = -0.32;
/** A slow sway, so light travels over the metal while nobody touches it. */
const SWAY = { far: 0.16, pace: 0.55 };
const TURN_EASE = 9;
const PLATE_RADIUS = 0.64;
const FLASH_S = 0.9;
const RING_LIGHT = 0.8;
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
  private readonly body: Body;
  private readonly ring: THREE.MeshStandardMaterial;
  private readonly own: { dispose: () => void }[] = [];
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
    this.body = new Body(theatre, options.slug, options.outfit, options.isStill);
    if (options.isMirrored) this.wanted = this.turned = -2 * FACING;

    this.ring = new THREE.MeshStandardMaterial({ color: "#05080a", emissive: this.body.glow, emissiveIntensity: RING_LIGHT });
    this.scene.add(this.body.root, this.plate(), roomLights(this.body.glow));
    this.scene.environment = theatre.room(this.body.glow);
    this.scene.environmentIntensity = ROOM.reflections;
  }

  /** The plate under the boots. */
  private plate(): THREE.Group {
    const steel = new THREE.MeshStandardMaterial({ color: "#1d2428", metalness: 0.2, roughness: 0.7 });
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
    const shadow = contactShadow();
    this.own.push(inner.geometry, shadow.geometry, shadow.material as THREE.Material);
    return new THREE.Group().add(top, light, inner, shadow);
  }

  /** Changes clothes. The pilot looks the new piece over unless it is only being put back. */
  wear(outfit: Outfit, isNew: boolean): void {
    const { body } = this;
    body.wear(outfit);
    this.isStale = true;
    if (!isNew || this.options.isStill) { body.play(body.stance); return; }
    this.flash = FLASH_S;
    // A new weapon is shown in its stance at once; clothes get a look over first.
    body.play(body.move === body.stance ? "admire" : body.stance);
  }

  cheer(): void { this.perform("cheer"); }

  perform(move: string): void {
    if (this.options.isStill) return;
    this.flash = FLASH_S;
    this.body.play(move, { fade: 0.1, isForced: true });
  }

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

  update(dt: number): boolean {
    if (this.options.isStill) {
      if (!this.isStale) return false;
      this.body.mixer.update(0);
    } else {
      this.clock += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.body.mixer.update(dt);
      this.turned += (this.wanted - this.turned) * Math.min(1, dt * TURN_EASE);
    }
    const sway = this.isTouched || this.options.isStill ? 0 : Math.sin(this.clock * SWAY.pace) * SWAY.far;
    this.body.root.rotation.y = FACING + this.turned + sway;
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
    this.body.dispose();
    this.own.forEach((o) => o.dispose());
    this.scene.traverse((o) => { if (o instanceof THREE.DirectionalLight) o.dispose(); });
  }
}
