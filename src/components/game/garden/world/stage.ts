/** Runs the garden in a canvas: frame pacing, picture quality and fingers. */
import type { Outfit } from "@/lib/wardrobe/types";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { isRipe } from "@/lib/garden/growth";
import type { Point } from "@/lib/garden/layout";
import { QUALITY, nextQuality, startingQuality } from "@/lib/garden/quality";
import type { BedVisual } from "./beds";
import type { LandmarkId } from "./landmarks";
import { cropPictures } from "./thumbs";
import { GardenWorld, type WorldEvents } from "./world";

const IDLE_FRAME_MS = 33;
const LINGER_MS = 1200;
const MAX_STEP_S = 0.05;
const TAP_SLOP = 9;
const SAMPLE_FRAMES = 45;
/** The first judgement is quicker, so a slow phone is helped before the player starts to move around. */
const FIRST_SAMPLE_FRAMES = 16;
/** Frames right after opening are slow on any device, because everything is being sent to the graphics chip. */
const LOADING_MS = 2500;
const QUALITY_KEY = "garden-quality";
const WHEEL_ZOOM = 0.0011;
const BED_HEIGHTS = [0.5, 1.15] as const;

export interface StageEvents extends Omit<WorldEvents, "onFrame"> {
  onFrame: (world: GardenWorld) => void;
  onBed: (plotId: string) => void;
  /** A ripe bed was swept over. */
  onSweepPick: (plotId: string) => void;
  onSweepSow: (plotId: string) => void;
  onLandmark: (id: LandmarkId, propertyId: string) => void;
  onNextDome: () => void;
  onYard: () => void;
  onNothing: () => void;
}

type Gesture = { kind: "wait" | "pan" | "pick" | "sow"; start: { x: number; y: number }; last: Point | null; bed: BedVisual | null; speed: Point; at: number };

export class GardenStage {
  readonly world: GardenWorld;
  readonly pictures: Record<string, string>;
  /** When set, sweeping over empty beds plants them. */
  isSowing = false;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private readonly cleanup: (() => void)[] = [];
  private gesture: Gesture | null = null;
  private pinch: { span: number; middle: { x: number; y: number } } | null = null;
  private frame = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private last = 0;
  private awakeUntil = 0;
  private readonly bestRatio: number;
  private quality = 0;
  private hasJudged = false;
  private openedAt = Infinity;
  private samples: number[] = [];
  private isStopped = false;
  private calm = false;
  private box = { left: 0, top: 0, width: 1, height: 1 };
  /** Recent milliseconds between drawn frames, for measuring. */
  readonly frameTimes: number[] = [];

  constructor(private readonly canvas: HTMLCanvasElement, private readonly events: StageEvents, options: { calm: boolean; pilot: string; outfit: Outfit }) {
    const phone = window.matchMedia("(pointer: coarse)").matches;
    this.bestRatio = Math.min(window.devicePixelRatio || 1, phone ? 1.6 : 2);
    this.world = new GardenWorld(canvas, { ...events, onFrame: () => events.onFrame(this.world) }, { lowPower: phone, pilot: options.pilot, outfit: options.outfit });
    this.calm = options.calm;
    this.world.setCalm(options.calm);
    this.pictures = cropPictures(this.world.renderer);
    // One step better than it ended last time, in case that visit was slow for another reason.
    this.setQuality(Math.max(0, startingQuality(window.localStorage.getItem(QUALITY_KEY)) - 1));
    const observer = new ResizeObserver(() => { this.resize(); this.wake(); });
    observer.observe(canvas);
    this.cleanup.push(() => observer.disconnect());
    this.listen();
  }

  start(): void {
    this.world.pilot.loadModel().then(() => { this.openedAt = performance.now(); this.wake(5000); }).catch((error: unknown) => {
      console.error("[garden] pilot model failed, keeping the stand-in", error);
      this.openedAt = performance.now();
    });
    this.wake(6000);
  }

  sync(state: HydroponicsGameState, clockOffset: number): void {
    this.world.sync(state, clockOffset);
    this.wake();
  }

  wake(ms = LINGER_MS): void {
    this.awakeUntil = Math.max(this.awakeUntil, performance.now() + ms);
    if (this.isStopped || document.hidden) return;
    clearTimeout(this.timer);
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (stamp: number): void => {
    this.frame = 0;
    if (this.isStopped || document.hidden) { this.last = 0; return; }
    const gap = this.last ? stamp - this.last : 16;
    this.last = stamp;
    this.world.draw(Math.min(MAX_STEP_S, gap / 1000));
    const fast = this.world.lively || stamp < this.awakeUntil;
    if (fast) this.measure(gap);
    if (fast) this.frame = requestAnimationFrame(this.tick);
    else if (!this.calm) this.timer = setTimeout(() => { this.frame = requestAnimationFrame(this.tick); }, IDLE_FRAME_MS - 14);
    else this.sleepUntilChange();
  };

  /** With motion turned off nothing is drawn until a plant reaches its next stage. */
  private sleepUntilChange(): void {
    this.last = 0;
    const next = this.world.nextChangeAt;
    if (next !== null) this.timer = setTimeout(() => this.wake(300), Math.max(50, next - this.world.now));
  }

  /** Lowers the picture quality when frames run late. It never goes back up, to avoid flicker. */
  private measure(gap: number): void {
    this.frameTimes.push(gap);
    if (this.frameTimes.length > 600) this.frameTimes.shift();
    if (performance.now() - this.openedAt < LOADING_MS) return;
    this.samples.push(gap);
    if (this.samples.length < (this.hasJudged ? SAMPLE_FRAMES : FIRST_SAMPLE_FRAMES)) return;
    this.hasJudged = true;
    const next = nextQuality(this.quality, this.samples);
    this.samples = [];
    if (next === this.quality) return;
    this.setQuality(next);
    window.localStorage.setItem(QUALITY_KEY, String(next));
  }

  setQuality(level: number): void {
    this.quality = level;
    this.world.setQuality(level);
    this.resize();
  }

  get level(): number { return this.quality; }
  get pixelRatio(): number { return Math.min(this.bestRatio, QUALITY[this.quality].ratio); }

  private resize(): void {
    const box = this.canvas.getBoundingClientRect();
    this.box = { left: box.left, top: box.top, width: Math.max(1, box.width), height: Math.max(1, box.height) };
    this.world.resize(this.box.width, this.box.height, this.pixelRatio);
  }

  // ── Fingers ──

  private listen(): void {
    const on = <K extends keyof HTMLElementEventMap>(name: K, run: (e: HTMLElementEventMap[K]) => void, passive = true) => {
      this.canvas.addEventListener(name, run, { passive });
      this.cleanup.push(() => this.canvas.removeEventListener(name, run));
    };
    on("pointerdown", (e) => this.down(e));
    on("pointermove", (e) => this.movePointer(e));
    on("pointerup", (e) => this.up(e, true));
    on("pointercancel", (e) => this.up(e, false));
    on("pointerleave", () => this.hover(null));
    on("wheel", (e) => {
      e.preventDefault();
      const n = this.toView(e.clientX, e.clientY);
      this.world.rig.zoom(Math.exp(e.deltaY * WHEEL_ZOOM * (e.ctrlKey ? 6 : 1)), this.world.rig.groundAt(n.x, n.y));
      this.wake();
    }, false);
    const onVisible = () => { this.last = 0; if (!document.hidden) this.wake(); };
    document.addEventListener("visibilitychange", onVisible);
    this.cleanup.push(() => document.removeEventListener("visibilitychange", onVisible));
  }

  private toView(x: number, y: number): { x: number; y: number } {
    return { x: ((x - this.box.left) / this.box.width) * 2 - 1, y: 1 - ((y - this.box.top) / this.box.height) * 2 };
  }

  private groundUnder(e: { clientX: number; clientY: number }): Point | null {
    const n = this.toView(e.clientX, e.clientY);
    return this.world.rig.groundAt(n.x, n.y);
  }

  /** Looks at soil height first, then at plant height, because tall plants lean over the bed behind. */
  private bedUnder(e: { clientX: number; clientY: number }, slack = 0.25): BedVisual | null {
    const n = this.toView(e.clientX, e.clientY);
    for (const height of BED_HEIGHTS) {
      const p = this.world.rig.groundAt(n.x, n.y, height);
      const bed = p && this.world.beds.at(p.x, p.z, slack);
      if (bed && (height === BED_HEIGHTS[0] || (bed.plot.cropId && !bed.waiting))) return bed;
    }
    return null;
  }

  private down(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.wake();
    if (this.pointers.size === 2) { this.startPinch(); return; }
    if (this.pointers.size > 2) return;
    const bed = this.bedUnder(e);
    this.gesture = { kind: "wait", start: { x: e.clientX, y: e.clientY }, last: this.groundUnder(e), bed, speed: { x: 0, z: 0 }, at: e.timeStamp };
    this.world.rig.hold();
  }

  private movePointer(e: PointerEvent): void {
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 0) { this.hover(this.bedUnder(e), e); return; }
    this.wake();
    if (this.pinch) { this.movePinch(); return; }
    const g = this.gesture;
    if (!g) return;
    if (g.kind === "wait") {
      if (Math.hypot(e.clientX - g.start.x, e.clientY - g.start.y) < TAP_SLOP) return;
      g.kind = this.gestureFor(g.bed);
    }
    if (g.kind === "pan") this.pan(g, e);
    else this.sweep(g.kind === "pick", g, e);
  }

  private gestureFor(bed: BedVisual | null): "pan" | "pick" | "sow" {
    if (bed && !bed.waiting && isRipe(bed.plot, this.world.now)) return "pick";
    return bed && this.isSowing && !bed.plot.cropId ? "sow" : "pan";
  }

  private sweep(isPicking: boolean, g: Gesture, e: PointerEvent): void {
    for (const bed of [g.bed, this.bedUnder(e, 0.1)]) {
      if (!bed) continue;
      if (isPicking && !bed.waiting && isRipe(bed.plot, this.world.now)) this.events.onSweepPick(bed.plot.id);
      if (!isPicking && !bed.plot.cropId) this.events.onSweepSow(bed.plot.id);
    }
    g.bed = null;
  }

  private pan(g: Gesture, e: PointerEvent): void {
    const here = this.groundUnder(e);
    if (!here || !g.last) return;
    const [dx, dz] = [g.last.x - here.x, g.last.z - here.z];
    this.world.rig.pan(dx, dz);
    const dt = Math.max(1, e.timeStamp - g.at) / 1000;
    g.at = e.timeStamp;
    g.speed = { x: g.speed.x * 0.6 + (dx / dt) * 0.4, z: g.speed.z * 0.6 + (dz / dt) * 0.4 };
    // The camera moved with the finger, so the same spot is under it again.
    g.last = this.groundUnder(e);
  }

  private up(e: PointerEvent, isTap: boolean): void {
    this.pointers.delete(e.pointerId);
    this.wake();
    if (this.pinch) {
      if (this.pointers.size < 2) { this.pinch = null; this.gesture = null; this.world.rig.release(0, 0); }
      return;
    }
    const g = this.gesture;
    this.gesture = null;
    const isFlick = g?.kind === "pan" && e.timeStamp - g.at < 60 && !this.calm;
    this.world.rig.release(isFlick ? g.speed.x : 0, isFlick ? g.speed.z : 0);
    if (g?.kind === "wait" && isTap) this.tap(e, g.bed);
  }

  private startPinch(): void {
    const [a, b] = [...this.pointers.values()];
    this.gesture = null;
    this.pinch = { span: Math.hypot(a.x - b.x, a.y - b.y), middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    this.world.rig.hold();
  }

  private movePinch(): void {
    const [a, b] = [...this.pointers.values()];
    if (!this.pinch || !b) return;
    const span = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const from = this.groundUnder({ clientX: this.pinch.middle.x, clientY: this.pinch.middle.y });
    const to = this.groundUnder({ clientX: middle.x, clientY: middle.y });
    if (from && to) this.world.rig.pan(from.x - to.x, from.z - to.z);
    this.world.rig.zoom(this.pinch.span / span, this.groundUnder({ clientX: middle.x, clientY: middle.y }), true);
    this.pinch = { span, middle };
  }

  private hover(bed: BedVisual | null, e?: PointerEvent): void {
    const id = bed?.plot.id ?? null;
    if (this.world.beds.hovered !== id) { this.world.beds.hovered = id; this.wake(200); }
    this.canvas.style.cursor = id || (e && this.objectUnder(e)) ? "pointer" : "grab";
  }

  private objectUnder(e: PointerEvent): (() => void) | null {
    const n = this.toView(e.clientX, e.clientY);
    const near = this.world.landmarks
      .map((mark) => ({ mark, d: this.world.rig.hits(n.x, n.y, mark, mark.height, mark.radius) }))
      .filter((h): h is { mark: typeof h.mark; d: number } => h.d !== null)
      .sort((a, b) => a.d - b.d)[0];
    if (near) return () => this.events.onLandmark(near.mark.id, near.mark.propertyId);
    const ground = this.world.rig.groundAt(n.x, n.y);
    const dome = ground && this.world.shownDomes().find((d) => Math.hypot(d.x - ground.x, d.z - ground.z) < d.radius);
    if (dome) return this.world.isForSale(dome.propertyId) ? () => this.events.onNextDome() : null;
    const yard = this.world.outside.screenSpot();
    const [x, y] = [(n.x + 1) / 2, (1 - n.y) / 2];
    const shape = this.box.height / this.box.width;
    return Math.hypot(x - yard.x, (y - yard.y) * shape) < yard.reach ? () => this.events.onYard() : null;
  }

  private tap(e: PointerEvent, bed: BedVisual | null): void {
    if (bed) { this.events.onBed(bed.plot.id); return; }
    (this.objectUnder(e) ?? (() => this.events.onNothing()))();
  }

  dispose(): void {
    this.isStopped = true;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.cleanup.forEach((run) => run());
    this.world.dispose();
  }
}
