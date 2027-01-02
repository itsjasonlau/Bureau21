/** One pilot's model: its bones, its clothes and the move it is making. */
import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { getStarterCharacter, starterCharacters } from "@/lib/starter-characters";
import type { Outfit } from "@/lib/wardrobe/types";
import { Dresser, holdOf } from "./dresser";
import { hologram } from "./finishes";
import type { Theatre } from "./theatre";

const FADE_S = 0.28;
/** Moves that end by themselves. Falling ends on the floor. */
const ONCE: ReadonlySet<string> = new Set(["admire", "cheer", "fight-swing", "fight-thrust", "fight-shoot", "fight-punch", "fight-dodge", "fight-fall"]);

interface PlayOptions { fade?: number; speed?: number; isForced?: boolean }

export class Body {
  readonly root: THREE.Object3D;
  readonly glow: string;
  readonly mixer: THREE.AnimationMixer;
  readonly clips: ReadonlyMap<string, THREE.AnimationClip>;
  /** How the pilot stands between moves. */
  stance = "idle";
  private readonly dresser: Dresser;
  private readonly ghost: THREE.Material | null;
  private playing: THREE.AnimationAction | null = null;

  constructor(theatre: Theatre, slug: string, outfit: Outfit, private readonly isStill: boolean, isHologram = false) {
    const character = getStarterCharacter(slug);
    this.glow = character.glow;
    this.root = clone(theatre.pilot.scene);
    for (const c of starterCharacters) if (c.slug !== character.slug) this.root.getObjectByName(c.slug)?.removeFromParent();
    this.root.getObjectByName("wear-trainee-vest")?.removeFromParent();
    this.root.traverse((o) => {
      if (o.name.startsWith("tool-")) o.visible = false;
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
    this.ghost = isHologram ? hologram() : null;
    this.clips = new Map([...theatre.pilot.animations, ...theatre.wardrobe.animations].map((c) => [c.name, c]));
    this.mixer = new THREE.AnimationMixer(this.root);
    this.mixer.addEventListener("finished", ({ action }: { action: THREE.AnimationAction }) => {
      if (action === this.playing && action.getClip().name !== "fight-fall") this.play(this.stance);
    });
    this.dresser = new Dresser(this.root, character.slug, theatre.wardrobe.scene);
    this.wear(outfit);
    this.play(this.stance);
  }

  wear(outfit: Outfit): void {
    this.dresser.wear(outfit);
    this.stance = holdOf(outfit.weapon);
    const { ghost } = this;
    if (ghost) this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.material = ghost; });
  }

  get move(): string | undefined { return this.playing?.getClip().name; }

  play(name: string, { fade = FADE_S, speed = 1, isForced = false }: PlayOptions = {}): void {
    const clip = this.clips.get(name) ?? this.clips.get("idle");
    if (!clip) return;
    const next = this.mixer.clipAction(clip);
    if (next === this.playing && !isForced) return;
    const isOnce = ONCE.has(name);
    next.reset().setLoop(isOnce ? THREE.LoopOnce : THREE.LoopRepeat, Infinity).setEffectiveTimeScale(speed);
    next.clampWhenFinished = isOnce;
    next.play();
    if (this.playing && this.playing !== next) {
      if (this.isStill) this.playing.stop();
      else next.crossFadeFrom(this.playing, fade, false);
    }
    this.playing = next;
  }

  /** Shows the last picture of a move at once, for people who asked for no movement. */
  settle(name: string): void {
    this.play(name);
    if (this.playing) this.playing.time = this.playing.getClip().duration;
    this.mixer.update(0);
  }

  /** The models belong to the theatre and stay. */
  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.dresser.strip();
    this.ghost?.dispose();
    this.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
  }
}
