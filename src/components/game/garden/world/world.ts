/**
 * The garden itself. React hands it the save; it works out what changed and
 * plays it: a new crop sends the pilot over, an emptied bed bursts and its
 * produce flies to the store, an undone action simply disappears again.
 */
import type { Outfit } from "@/lib/wardrobe/types";
import * as THREE from "three";
import { getCurrentSeason, getInventoryCap, inventoryTotal } from "@/lib/hydroponics/engine";
import type { HydroponicsGameState, PlotState } from "@/lib/hydroponics/types";
import { isRipe, nextStageChange } from "@/lib/garden/growth";
import { DOMES, PAD_RADIUS, domeFor, gardenBounds, nextDome, type DomeSpot, type Point } from "@/lib/garden/layout";
import { standFor } from "@/lib/garden/path";
import { Backdrop } from "./backdrop";
import { Beds, type BedVisual } from "./beds";
import { DomeView } from "./domes";
import { Detail } from "./detail";
import { disposeModels } from "./models";
import { MARKET, type Landmark } from "./landmarks";
import { createMaterial, shared } from "./materials";
import { Outside } from "./outside";
import { Pilot } from "./pilot";
import { cropLook } from "./plants";
import { Rig } from "./rig";
import { Robots } from "./robots";
import { Signs } from "./signs";
import { Sparks } from "./sparks";
import { StoreFill } from "./store-fill";
import { bridgeBetween, padGeometry, shuttleGeometry } from "./structure";
import { Sun } from "./sun";
import { Together } from "./together";

const FRESH_PLANTING_MS = 6_000;
const MAX_PIECES = 9;
const WATER_REACH = 9;
const WATER = new THREE.Color("#9fe9ff");
const SEED = new THREE.Color("#ffd98a");
const MANY_DOMES = 3;
const FULL_BEDS_WITHIN = 70;
/** On a phone the sides of a very wide garden run off the screen, so the domes stay big enough to enjoy. */
const NARROW = 0.9;
const PILOT_LEAN = 0.5;
const NARROWEST_OVERVIEW = 0.72;
const INTRO_SECONDS = 4.6;
const INTRO_ROOM = 1.75;
const VISIT_ROOM = 1.1;

export interface WorldEvents {
  /** Some produce reached the store. */
  onLanded: () => void;
  onPlanted: () => void;
  onRipe: (plotId: string) => void;
  /** Called after every drawn frame, to move labels. */
  onFrame: () => void;
}

/** A bed in the front row, left of the middle, where no plant hides the pilot. */
function frontBed(dome: DomeSpot): string {
  const front = Math.max(...dome.beds.map((b) => b.z));
  const row = dome.beds.flatMap((b, i) => (b.z === front ? [i] : []));
  return `${dome.propertyId}_${row[Math.floor(row.length / 2)]}`;
}

export class GardenWorld {
  readonly rig = new Rig();
  readonly beds = new Beds();
  readonly outside = new Outside();
  readonly pilot: Pilot;
  readonly sparks: Sparks;
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly sky = new THREE.Scene();
  private readonly skyCamera = new THREE.Camera();
  private readonly backdrop = new Backdrop();
  private readonly robots = new Robots();
  private readonly sun = new Sun();
  private readonly pixels = { value: 900 };
  private readonly solid = createMaterial();
  private readonly cold = createMaterial({ cold: true });
  private readonly far = createMaterial({ doubleSided: true, packed: true });
  private bedTime = 0;
  private readonly domes = new Map<string, DomeView>();
  private readonly signs = new Signs();
  private readonly together = new Together({ signs: this.signs.material, alive: this.far, cold: this.cold });
  private readonly detail = new Detail(this.together);
  private views: readonly DomeView[] = [];
  private readonly fill = new StoreFill();
  private readonly pad: THREE.Group;
  private readonly frustum = new THREE.Frustum();
  private spots: readonly DomeSpot[] = [];
  private marks: readonly Landmark[] = [MARKET];
  private state: HydroponicsGameState | null = null;
  private clockOffset = 0;
  private stageChangeAt: number | null = null;
  private time = 0;
  private calm = false;

  constructor(canvas: HTMLCanvasElement, private readonly events: WorldEvents, options: { lowPower: boolean; pilot: string; outfit: Outfit }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", stencil: false });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.sun.attach(this.renderer, this.scene, options.lowPower);
    this.sky.add(this.backdrop.mesh);
    this.sparks = new Sparks(this.pixels);
    this.pilot = new Pilot(standFor("p1_1"), options.pilot, options.outfit, this.renderer, () => this.sun.refresh());
    this.pilot.findThirsty = () => this.thirstyBed();
    this.pilot.onDrop = ({ kind, at, push }) => this.sparks.drip(at, push, kind === "water" ? WATER : SEED, kind === "water" ? 0.1 : 0.13);
    this.pilot.onBeam = (from, to) => [from, to].forEach((at) => this.sparks.burst(at.setY(1.2), ["#7dfff0", "#ffffff"], 26, 2.4, 0.1));
    this.pad = this.buildPad();
    // three.js works out every place in the garden again each frame, unless the things at the top are marked as fixed.
    for (const fixed of [this.scene, this.beds.group, this.robots.group, this.pad]) fixed.matrixAutoUpdate = false;
    this.scene.add(this.pad, this.together.group, this.beds.group, this.robots.group, this.pilot.group, this.sparks.group, this.fill.group);
  }

  private buildPad(): THREE.Group {
    const group = new THREE.Group();
    const pad = new THREE.Mesh(padGeometry(PAD_RADIUS), this.solid);
    const shuttle = new THREE.Mesh(shuttleGeometry(), this.solid);
    pad.position.set(MARKET.x, 0, MARKET.z);
    shuttle.position.set(MARKET.x, 0.2, MARKET.z);
    shuttle.rotation.y = 0.35;
    const bridge = new THREE.Mesh(bridgeBetween(DOMES[0], { ...MARKET, radius: PAD_RADIUS }), this.solid);
    for (const m of [pad, shuttle, bridge]) { m.castShadow = true; m.receiveShadow = true; }
    group.add(pad, shuttle, bridge);
    return group;
  }

  get now(): number { return Date.now() + this.clockOffset; }

  setCalm(calm: boolean): void {
    this.calm = calm;
    shared.uWind.value = calm ? 0 : 1;
  }

  /** For things that are not part of the save, such as the decoration preview. */
  addExtra(group: THREE.Group): void { this.scene.add(group); }
  removeExtra(group: THREE.Group): void { this.scene.remove(group); }
  refreshShadows(): void { this.sun.refresh(); }

  /** Every dome on screen, owned first, then the next one for sale. */
  shownDomes(): readonly DomeSpot[] { return this.spots; }

  isForSale(propertyId: string): boolean { return this.domes.get(propertyId)?.mode === "cold"; }

  get landmarks(): readonly Landmark[] { return this.marks; }

  /** Picture quality, 0 is the best. See `lib/garden/quality.ts`. */
  setQuality(level: number): void {
    this.detail.level = level;
    this.sun.every = this.detail.every;
  }

  sync(state: HydroponicsGameState, clockOffset: number): void {
    this.clockOffset = clockOffset;
    const first = this.state === null;
    this.state = state;
    const now = this.now;
    this.syncDomes(state, now, first);
    const { planted, emptied } = this.beds.sync(state, now);
    if (first) this.pilot.startAt(standFor(frontBed(domeFor(this.homeId))));
    else {
      planted.forEach((bed) => this.welcome(bed, now));
      emptied.forEach(({ bed, plot }) => this.seeOff(bed, plot, now));
    }
    const crew = this.landmarks.find((l) => l.id === "crew");
    if (crew) this.robots.sync(state.staff, crew);
    this.fill.set(inventoryTotal(state.inventory) / getInventoryCap(state.techUnlocked));
    this.stageChangeAt = nextStageChange(state, now);
    this.sun.refresh();
  }

  private syncDomes(state: HydroponicsGameState, now: number, first: boolean): void {
    const ownedIds = state.properties.map((p) => p.id);
    const next = nextDome(ownedIds);
    const season = getCurrentSeason(state.seasonEpoch, now).id;
    this.sun.setMood(season);
    const wanted = new Map<string, "alive" | "cold">(ownedIds.map((id) => [id, "alive"] as const));
    if (next) wanted.set(next.propertyId, "cold");
    for (const [id, view] of this.domes) {
      if (wanted.get(id) === view.mode) continue;
      this.scene.remove(view.group);
      view.dispose();
      this.domes.delete(id);
    }
    for (const [id, mode] of wanted) {
      if (!this.domes.has(id)) {
        const view = new DomeView(domeFor(id), mode, { solid: this.solid, cold: this.cold, far: this.far }, this.pixels, this.signs);
        if (!first && mode === "alive" && !this.calm) view.startWaking();
        this.domes.set(id, view);
        this.scene.add(view.group);
      }
      this.domes.get(id)?.setSeason(season);
    }
    this.views = [...this.domes.values()];
    this.spots = this.views.map((d) => d.dome);
    this.marks = [MARKET, ...this.views.flatMap((d) => d.landmarks)];
    for (const p of state.properties) this.domes.get(p.id)?.setEquipment(p.equipment);
    this.together.sync(this.views);
    const store = this.landmarks.find((l) => l.id === "store");
    if (store) this.fill.place(store);
    this.rig.setBounds(gardenBounds(this.shownDomes()));
  }

  /** A bed near the pilot that is still growing. */
  private thirstyBed(): string | null {
    if (this.calm) return null;
    const at = this.pilot.position;
    const near = [...this.beds.visuals.values()].filter((b) => b.plot.cropId && b.stage < 3 && Math.hypot(b.x - at.x, b.z - at.z) < WATER_REACH);
    return near.length > 0 ? near[Math.floor(Math.random() * near.length)].plot.id : null;
  }

  /** A crop appeared. New ones are planted by the pilot, restored ones are simply there again. */
  private welcome(bed: BedVisual, now: number): void {
    const age = now - (bed.plot.plantedAt ?? now);
    if (age > FRESH_PLANTING_MS || this.calm) return;
    bed.waiting = true;
    this.pilot.add({
      plotId: bed.plot.id, clip: "plant",
      onDone: () => {
        Object.assign(bed, { waiting: false, popAge: 0 });
        this.sparks.burst(new THREE.Vector3(bed.x, 0.6, bed.z), ["#8a5a3c", "#b98456", "#8fe3ff"], 16, 2);
        this.sun.refresh();
        this.events.onPlanted();
      },
    });
  }

  private seeOff(bed: BedVisual, plot: PlotState, now: number): void {
    if (bed.waiting) {
      bed.waiting = false;
      this.pilot.cancel(plot.id);
      return;
    }
    if (!plot.cropId || !isRipe(plot, now)) return;
    const look = cropLook(plot.cropId);
    const from = new THREE.Vector3(bed.x, 0.5 + look.heart * 0.6, bed.z);
    if (this.calm) { this.events.onLanded(); return; }
    this.sparks.burst(from, [look.light, "#ffffff", "#7fe08a", look.light], 30, 4.2);
    this.sparks.send(plot.cropId, from, Math.min(MAX_PIECES, Math.max(3, plot.yieldAmount)), () => this.storePoint(), () => {
      this.fill.bump();
      this.events.onLanded();
    });
    this.pilot.celebrate();
  }

  /** The store when it can be seen, otherwise the edge of the screen nearest the counter. */
  private storePoint(): THREE.Vector3 {
    const store = this.landmarks.find((l) => l.id === "store");
    const at = new THREE.Vector3(store?.x ?? 0, 2.5, store?.z ?? 0);
    const seen = at.clone().project(this.rig.camera);
    if (Math.abs(seen.x) < 0.98 && Math.abs(seen.y) < 0.98) return at;
    const corner = this.rig.groundAt(0.1, 0.96, 3);
    return corner ? new THREE.Vector3(corner.x, 3, corner.z) : at;
  }

  /** The newest dome: the pilot starts there, and so does the camera. */
  get homeId(): string { return this.state?.properties.at(-1)?.id ?? DOMES[0].propertyId; }

  /** Opens wide with the glass and the planet in view, then drifts in. */
  reveal(seconds = INTRO_SECONDS): void {
    const home = domeFor(this.homeId);
    const near = this.rig.framing(home);
    const far = this.rig.framing(home, INTRO_ROOM);
    if (this.domes.size > MANY_DOMES) this.overview(0);
    else this.rig.place(far.x, far.z, far.distance);
    // A narrow screen cuts the sides off a dome, so it leans towards the pilot.
    const lean = this.rig.camera.aspect < NARROW && home.tier > 1 ? PILOT_LEAN : 0;
    const { x, z } = this.pilot.position;
    this.rig.glideTo(THREE.MathUtils.lerp(near.x, x, lean), THREE.MathUtils.lerp(near.z, z, lean), near.distance, this.calm ? 0 : seconds);
  }

  show(propertyId: string, seconds = 1.1, room = 1): void {
    const f = this.rig.framing(domeFor(propertyId), room);
    this.rig.glideTo(f.x, f.z, f.distance, this.calm ? 0 : seconds);
  }

  /** Goes to the pilot, close enough to see them work. */
  findPilot(seconds: number): void {
    const { x, z } = this.pilot.position;
    this.rig.glideTo(x, z, Math.min(this.rig.distance, this.rig.framing(DOMES[0]).distance), this.calm ? 0 : seconds);
  }

  /** Brings an object into view while keeping its dome on screen. */
  visit(id: Landmark["id"], seconds: number): void {
    const mark = this.landmarks.find((l) => l.id === id);
    if (!mark) return;
    const dome = domeFor(mark.propertyId);
    const f = this.rig.framing(dome, VISIT_ROOM);
    this.rig.glideTo(dome.x + (mark.x - dome.x) * 0.5, dome.z + (mark.z - dome.z) * 0.5, f.distance, this.calm ? 0 : seconds);
  }

  /** Pulls back until every dome is in view. */
  overview(seconds: number): void {
    const b = gardenBounds(this.shownDomes());
    const span = Math.max((b.maxX - b.minX) / THREE.MathUtils.clamp(this.rig.camera.aspect, NARROWEST_OVERVIEW, 1.3), (b.maxZ - b.minZ) * 0.95);
    this.rig.glideTo((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, Math.min(this.rig.maxDistance, span * 2.05), this.calm ? 0 : seconds);
  }

  resize(width: number, height: number, ratio: number): void {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.rig.resize(width / height);
    this.outside.resize(width / height);
    this.backdrop.repaint(this.renderer, width, height);
    this.pixels.value = (height * ratio) / Math.tan(THREE.MathUtils.degToRad(13)) / 2;
    if (this.state) this.rig.setBounds(gardenBounds(this.shownDomes()));
  }

  /** True when the picture is changing in a way that deserves every frame. */
  get lively(): boolean {
    return this.rig.moving || this.pilot.busy || this.sparks.busy || this.views.some((d) => d.waking);
  }

  get nextChangeAt(): number | null { return this.stageChangeAt; }

  draw(dt: number): void {
    const now = this.now;
    if (!this.calm) this.time += dt;
    shared.uTime.value = this.time;
    this.rig.lean = this.pilot.isWorking && !this.calm ? 1 : 0;
    this.rig.update(dt);
    const wasBusy = this.pilot.busy;
    this.pilot.update(dt);
    this.pilot.sizeFor(this.rig.distance * Math.min(1, this.rig.camera.aspect + 0.25));
    if (!this.calm) this.robots.update(dt, this.time);
    this.sparks.update(dt);
    this.fill.update(dt);
    if (this.views.some((d) => d.waking)) {
      this.views.forEach((d) => d.update(dt));
      this.together.flash(this.views);
    }
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.rig.camera.projectionMatrix, this.rig.camera.matrixWorldInverse));
    if (this.detail.update(this.views, this.span, this.rig, this.rig.moving)) this.sun.refresh();
    this.pilot.simplify(this.detail.isPlain);
    this.bedTime += dt;
    if (this.detail.isDue()) {
      const near = this.detail.isSparse ? 0 : this.closeness();
      const { busy, grew } = this.beds.update(now, this.bedTime, this.time, near, this.detail.plants, (id) => this.isVisible(id));
      this.bedTime = 0;
      grew.forEach((bed) => this.celebrateGrowth(bed));
      if (busy || grew.length > 0) this.sun.refresh();
    }
    if ((wasBusy && !this.pilot.busy) || this.views.some((d) => d.waking)) this.sun.refresh();
    this.sun.follow(this.rig.x, this.rig.z, this.rig.distance, this.rig.camera.aspect);
    this.sun.settle();
    this.render();
    this.events.onFrame();
  }

  /** Camera distance, shortened for a narrow picture, which shows less. */
  private get span(): number { return this.rig.distance * Math.min(1, this.rig.camera.aspect); }

  /** 1 near the ground, falling to 0 when the whole garden is in view. */
  private closeness(): number {
    return 1 - THREE.MathUtils.smoothstep(this.span, FULL_BEDS_WITHIN, FULL_BEDS_WITHIN * 1.35);
  }

  private isVisible(propertyId: string): boolean {
    const dome = domeFor(propertyId);
    return this.frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(dome.x, 1, dome.z), dome.radius + 1));
  }

  private celebrateGrowth(bed: BedVisual): void {
    if (!bed.plot.cropId || this.state === null) return;
    this.stageChangeAt = nextStageChange(this.state, this.now);
    const at = new THREE.Vector3(bed.x, 0.9, bed.z);
    if (bed.stage === 3) {
      this.sparks.burst(at, [cropLook(bed.plot.cropId).light, "#ffffff"], 20, 2.8, 0.25);
      this.events.onRipe(bed.plot.id);
    } else {
      this.sparks.burst(at, ["#8fe07f", "#c8f59a"], 8, 1.6, 0.4);
    }
  }

  private render(): void {
    const { renderer, rig } = this;
    this.backdrop.shift(rig.x, rig.z);
    this.outside.update(this.time, rig.x, rig.z);
    renderer.clear();
    renderer.render(this.sky, this.skyCamera);
    renderer.render(this.outside.scene, this.outside.camera);
    renderer.clearDepth();
    renderer.render(this.scene, rig.camera);
  }

  /** Screen position, 0 to 1, of a point in the garden. */
  project(at: Point, y: number): { x: number; y: number; inFront: boolean } {
    const p = new THREE.Vector3(at.x, y, at.z).project(this.rig.camera);
    return { x: p.x / 2 + 0.5, y: 0.5 - p.y / 2, inFront: p.z < 1 };
  }

  dispose(): void {
    this.domes.forEach((d) => d.dispose());
    this.pad.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    for (const part of [this.beds, this.robots, this.sparks, this.pilot, this.outside, this.backdrop, this.fill, this.signs, this.together, this.sun, this.solid, this.cold, this.far]) part.dispose();
    disposeModels();
    this.renderer.dispose();
  }
}
