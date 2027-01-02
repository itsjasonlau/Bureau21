/**
 * One graphics context draws every live pilot on the page. Each pilot is drawn
 * into a corner of it and copied to that pilot's own canvas, so a page with two
 * pilots, or the next page, does not load the models again.
 */
import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { loadModel, loadWardrobe, modelUrls } from "./load-model";
import { ROOM, studioLight } from "./room";

export interface Act {
  /** Size of the picture in real pixels. */
  readonly size: { width: number; height: number };
  readonly context: CanvasRenderingContext2D;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  /** Moves everything on. False when the last picture is still right. */
  update: (dt: number) => boolean;
  fail: () => void;
}

/** A phone draws every second frame, which is smooth enough for someone standing still. */
const PHONE_FRAME_S = 1 / 31;
const LONGEST_STEP_S = 0.1;

export class Theatre {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly acts = new Set<Act>();
  private readonly rooms = new Map<string, THREE.Texture>();
  private readonly shortestFrame: number;
  private readonly buffer = { width: 1, height: 1 };
  private frame = 0;
  private last = 0;

  constructor(readonly pilot: GLTF, readonly wardrobe: GLTF, onLost: () => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    // Reading each error log stops the page for about 60 ms.
    this.renderer.debug.checkShaderErrors = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = ROOM.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.setScissorTest(true);
    this.shortestFrame = window.matchMedia("(pointer: coarse)").matches ? PHONE_FRAME_S : 0;
    this.renderer.domElement.addEventListener("webglcontextlost", () => {
      cancelAnimationFrame(this.frame);
      const acts = [...this.acts];
      this.acts.clear();
      onLost();
      this.renderer.dispose();
      for (const act of acts) act.fail();
    });
  }

  /** What metal mirrors, with a strip of light in the pilot's own colour. */
  room(tint: string): THREE.Texture {
    const known = this.rooms.get(tint);
    if (known) return known;
    const { texture } = studioLight(this.renderer, tint);
    this.rooms.set(tint, texture);
    return texture;
  }

  /** Prepares everything an act draws with while the page stays free, so its first picture does not freeze it. */
  async warm({ scene, camera }: Act): Promise<void> { await this.renderer.compileAsync(scene, camera); }

  enter(act: Act): void {
    this.acts.add(act);
    if (this.frame === 0) this.next();
  }

  leave(act: Act): void {
    this.acts.delete(act);
    if (this.acts.size > 0) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
  }

  private next(): void { this.frame = requestAnimationFrame((now) => this.draw(now / 1000)); }

  private draw(now: number): void {
    this.next();
    const passed = this.last === 0 ? 0 : now - this.last;
    if (this.last !== 0 && passed < this.shortestFrame) return;
    this.last = now;
    for (const act of this.acts) if (act.update(Math.min(passed, LONGEST_STEP_S))) this.show(act);
  }

  private show({ size: { width, height }, scene, camera, context }: Act): void {
    if (width > this.buffer.width || height > this.buffer.height) {
      this.buffer.width = Math.max(width, this.buffer.width);
      this.buffer.height = Math.max(height, this.buffer.height);
      this.renderer.setSize(this.buffer.width, this.buffer.height, false);
    }
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.setScissor(0, 0, width, height);
    this.renderer.render(scene, camera);
    context.clearRect(0, 0, width, height);
    // The graphics context counts from the bottom, a picture from the top.
    context.drawImage(this.renderer.domElement, 0, this.buffer.height - height, width, height, 0, 0, width, height);
  }
}

let open: Promise<Theatre> | null = null;

/** The one theatre of this visit. After a failure the next pilot tries again. */
export function theatre(): Promise<Theatre> {
  const close = () => { open = null; };
  open ??= Promise.all([loadModel(modelUrls().pilot), loadWardrobe()])
    .then(([pilot, wardrobe]) => new Theatre(pilot, wardrobe, close))
    .catch((error: unknown) => {
      close();
      throw error;
    });
  return open;
}
