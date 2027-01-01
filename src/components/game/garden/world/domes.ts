/** One glass dome and everything in it that is not a crop. */
import * as THREE from "three";
import { PROPERTIES } from "@/lib/hydroponics/config";
import { CAMERA_YAW, domeFor, DOMES, MARKET_PAD, type DomeSpot } from "@/lib/garden/layout";
import { LAMP_LOOK, SEASON_LOOKS, air, moths, type SeasonLook } from "./ambient";
import { fittingsGeometry, lampLight, spray } from "./fittings";
import { GREEN_KINDS, greenModel, scatter, type Green } from "./greenery";
import { buildFarDome } from "./far-dome";
import { merge, pose } from "./geo";
import { haze } from "./haze";
import { landmarkModel, landmarksFor, pieceSpot, signSpot, type Landmark } from "./landmarks";
import type { Signs } from "./signs";
import { themeFor, type Theme } from "./themes";
import { createMaterial } from "./materials";
import { bridgeAngles, bridgeBetween, deckGeometry, groundGeometry, pathGeometry } from "./structure";

const WAKE_SECONDS = 2.6;
const GHOST = "#67d8ff";

/** The real dome, its light model, or nothing because all domes are drawn as one. */
export type DomeDetail = "full" | "simple" | "none";
export type DomeMode = "alive" | "cold";

interface Materials { solid: THREE.Material; cold: THREE.Material; far: THREE.Material }

/** Bridges leave towards the parent, the children and, for the first dome, the market pad. */
export function doorsOf(dome: DomeSpot): number[] {
  const linked = DOMES.filter((d) => d.parentId === dome.propertyId);
  const around = [...linked, ...(dome.parentId ? [domeFor(dome.parentId)] : []), ...(dome.tier === 1 ? [MARKET_PAD] : [])];
  return bridgeAngles(dome, around);
}

function isSunlit(dome: DomeSpot): boolean {
  return PROPERTIES.find((p) => p.id === dome.propertyId)?.type !== "indoor";
}

/** An empty dome keeps only bare stems and stones. */
const grows = (s: Green, cold: boolean) => !cold || (s.kind !== "flower" && s.kind !== "cap" && s.shade < 0.35);

export class DomeView {
  readonly group = new THREE.Group();
  readonly landmarks: Landmark[];
  private readonly greens = new THREE.Group();
  private readonly owned: (THREE.BufferGeometry | THREE.Material | THREE.InstancedMesh)[] = [];
  /** Parts that are drawn together with those of the other domes, placed from the middle of this dome. */
  face: THREE.BufferGeometry | null = null;
  light: THREE.BufferGeometry | null = null;
  /** How brightly the glass shines while the dome wakes up. */
  flash = 0;
  private fittings: THREE.Object3D[] = [];
  private fittingsKey = "";
  private seasonId = "";
  private seasonal: THREE.Object3D[] = [];
  private wake = WAKE_SECONDS;
  private ground: THREE.MeshLambertMaterial | null = null;
  private leaves: THREE.MeshLambertMaterial | null = null;
  private petals: THREE.MeshLambertMaterial | null = null;
  private readonly theme: Theme;
  private readonly body: THREE.Mesh;
  private readonly lawn: THREE.Mesh;
  private mist: THREE.Object3D[] = [];
  private spots: readonly Green[] = [];
  private simple: THREE.Mesh | null = null;
  private building: ReturnType<typeof buildFarDome> | null = null;
  private shown: DomeDetail = "full";
  private hasAir = true;
  private isSparse = false;

  constructor(readonly dome: DomeSpot, readonly mode: DomeMode, private readonly materials: Materials, private readonly pixels: { value: number }, signs: Signs) {
    this.theme = themeFor(dome.tier);
    const cold = mode === "cold";
    const doors = doorsOf(dome);
    this.landmarks = cold ? [] : landmarksFor(dome, doors);
    this.group.position.set(dome.x, 0, dome.z);
    this.hold(this.group);
    const solids = [deckGeometry(dome.radius, dome.tier * 13, this.theme), pathGeometry(dome), this.piece(doors)];
    if (dome.parentId) solids.push(bridgeBetween(domeFor(dome.parentId), dome).translate(-dome.x, 0, -dome.z));
    for (const mark of this.landmarks) {
      if (mark.id !== "market") solids.push(pose(landmarkModel(mark.id).clone(), { at: [mark.x - dome.x, 0.12, mark.z - dome.z], turn: [0, 0.5, 0] }));
    }
    if (cold) this.addGhostBeds();
    else {
      const at = signSpot(dome, doors, this.landmarks);
      const { face, post } = signs.build(dome.tier);
      this.face = face.translate(at.x - dome.x, 0.1, at.z - dome.z);
      solids.push(post.translate(at.x - dome.x, 0.1, at.z - dome.z));
      const soft = haze(dome);
      this.owned.push(face, ...soft.owned);
      this.mist = soft.parts;
      this.group.add(...soft.parts);
    }
    this.body = this.addMesh(merge(solids), cold ? materials.cold : materials.solid, true);
    this.ground = createMaterial({ cold });
    this.owned.push(this.ground);
    this.lawn = this.addMesh(groundGeometry(dome, this.theme), this.ground, false);
    this.addGreens(doors, cold);
    this.group.add(this.greens);
    this.hold(...this.group.children.filter((o) => o !== this.greens));
  }

  /** Nothing in a dome moves, so its places are worked out once. */
  private hold(...objects: THREE.Object3D[]): void {
    for (const o of objects) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  }

  /** The one big thing that makes this dome different from the others. It shows even before it is bought. */
  private piece(doors: readonly number[]): THREE.BufferGeometry {
    const at = pieceSpot(this.dome, doors);
    return pose(this.theme.piece(), { at: [at.x - this.dome.x, 0.1, at.z - this.dome.z], turn: [0, CAMERA_YAW * 0.8, 0], scale: at.scale });
  }

  private addMesh(geometry: THREE.BufferGeometry, material: THREE.Material, castShadow: boolean): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.owned.push(geometry);
    this.group.add(mesh);
    return mesh;
  }

  /** Outlines of the beds you would get. */
  private addGhostBeds(): void {
    const shape = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 0.5, 2.2));
    const line = new THREE.LineBasicMaterial({ color: GHOST, transparent: true, opacity: 0.75 });
    const fill = new THREE.MeshBasicMaterial({ color: GHOST, transparent: true, opacity: 0.13, depthWrite: false });
    const face = new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2);
    const at = (geo: THREE.BufferGeometry, y: number) => merge(this.dome.beds.map((b) => geo.clone().translate(b.x - this.dome.x, y, b.z - this.dome.z)));
    const [lines, tops] = [at(shape, 0.45), at(face, 0.7)];
    shape.dispose();
    face.dispose();
    this.owned.push(lines, tops, line, fill);
    this.group.add(new THREE.LineSegments(lines, line), new THREE.Mesh(tops, fill));
  }

  private addGreens(doors: readonly number[], cold: boolean): void {
    const spots = scatter(this.dome, [...this.landmarks.map((l) => ({ x: l.x, z: l.z, radius: l.radius })), pieceSpot(this.dome, doors), { ...signSpot(this.dome, doors, this.landmarks), radius: 1.1 }], doors);
    this.spots = spots.filter((s) => grows(s, cold));
    this.leaves = createMaterial({ instanced: true, doubleSided: true, cold });
    this.petals = createMaterial({ instanced: true, doubleSided: true, cold });
    this.owned.push(this.leaves, this.petals);
    const place = new THREE.Object3D();
    for (const kind of GREEN_KINDS) {
      const here = this.spots.filter((s) => s.kind === kind);
      if (here.length === 0) continue;
      const shape = new THREE.InstancedBufferGeometry();
      const source = greenModel(kind);
      shape.index = source.index;
      for (const name of Object.keys(source.attributes)) shape.setAttribute(name, source.attributes[name]);
      const state = new Float32Array(here.length * 4);
      const mesh = new THREE.InstancedMesh(shape, kind === "flower" ? this.petals : this.leaves, here.length);
      here.forEach((s, i) => {
        place.position.set(s.x, 0.12, s.z);
        place.rotation.set(0, s.turn, 0);
        place.scale.setScalar(s.scale * (kind === "puff" ? 0.92 : 1));
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
        state.set([s.turn * 3, 1, 0.82 + s.shade * 0.36, 0], i * 4);
      });
      shape.setAttribute("iState", new THREE.InstancedBufferAttribute(state, 4));
      mesh.castShadow = kind !== "grass" && kind !== "flower";
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.owned.push(shape, mesh);
      mesh.userData.kind = kind;
      this.hold(mesh);
      this.greens.add(mesh);
    }
  }

  /** Lights come on and everything grows in. Played when a dome has just been bought. */
  startWaking(): void { this.wake = 0; }
  get waking(): boolean { return this.wake < WAKE_SECONDS; }

  update(dt: number): void {
    if (!this.waking) return;
    this.wake = Math.min(WAKE_SECONDS, this.wake + dt);
    const t = this.wake / WAKE_SECONDS;
    const grow = 1 - Math.exp(-4.5 * t) * Math.cos(t * 9);
    this.greens.scale.set(1, t >= 1 ? 1 : Math.max(0.01, grow), 1);
    this.flash = Math.sin(Math.PI * t) * 0.9;
  }

  setSeason(seasonId: string): void {
    const sunlit = isSunlit(this.dome);
    const key = sunlit ? seasonId : "lamp";
    if (this.mode === "cold" || key === this.seasonId) return;
    this.seasonId = key;
    const look: SeasonLook = sunlit ? SEASON_LOOKS[seasonId] ?? LAMP_LOOK : LAMP_LOOK;
    this.ground?.color.setRGB(...look.tint);
    this.leaves?.color.setRGB(look.tint[0] * this.theme.leaves[0], look.tint[1] * this.theme.leaves[1], look.tint[2] * this.theme.leaves[2]);
    this.petals?.color.set(look.flowers);
    this.dropSimple();
    this.seasonal.forEach((o) => this.drop(o));
    this.seasonal = [air(this.dome, look, this.pixels), ...(sunlit ? [moths(this.dome)] : [])];
    this.hold(...this.seasonal);
    this.group.add(...this.seasonal);
    this.show();
  }

  /** Anything but "full" needs `prepareFar` first. Returns true when the dome looks different. */
  setDetail(shown: DomeDetail, hasAir: boolean, isSparse: boolean): boolean {
    if (shown === this.shown && hasAir === this.hasAir && isSparse === this.isSparse) return false;
    Object.assign(this, { shown, hasAir, isSparse });
    this.show();
    return true;
  }

  get far(): THREE.BufferGeometry | null { return this.simple?.geometry ?? null; }

  /** Does one small step of building the light model. Call it until `far` is there. */
  prepareFar(): void {
    if (this.simple) return;
    const plain = new THREE.Color(1, 1, 1);
    this.building ??= buildFarDome(
      [this.body, ...this.fittings].flatMap((o) => (o instanceof THREE.Mesh ? [o.geometry] : [])), this.lawn.geometry, this.spots,
      { ground: this.ground?.color ?? plain, leaves: this.leaves?.color ?? plain, petals: this.petals?.color ?? plain });
    const step = this.building.next();
    if (!step.done) return;
    this.building = null;
    this.simple = new THREE.Mesh(step.value, this.mode === "cold" ? this.materials.cold : this.materials.far);
    this.simple.castShadow = true;
    this.simple.receiveShadow = true;
    this.hold(this.simple);
    this.group.add(this.simple);
    this.show();
  }

  private dropSimple(): void {
    if (this.simple) this.drop(this.simple);
    this.simple = null;
    this.building = null;
    this.shown = "full";
  }

  private show(): void {
    const isFull = this.shown === "full";
    for (const o of [this.body, this.lawn, this.greens, ...this.fittings]) o.visible = isFull;
    if (this.simple) this.simple.visible = this.shown === "simple";
    this.greens.children.forEach((o) => { o.visible = !this.isSparse || o.userData.kind !== "grass"; });
    for (const o of [...this.mist, ...this.seasonal, ...this.fittings.filter((f) => f instanceof THREE.Points)]) o.visible = this.hasAir && (isFull || this.shown === "none");
  }

  /** Returns true when something was added, so the shadows can be redrawn. */
  setEquipment(equipment: Readonly<Record<string, number>>): boolean {
    const key = JSON.stringify(equipment);
    if (key === this.fittingsKey) return false;
    this.fittingsKey = key;
    this.dropSimple();
    this.fittings.forEach((o) => this.drop(o));
    this.fittings = [];
    const geometry = fittingsGeometry(this.dome, equipment);
    if (geometry) {
      const mesh = new THREE.Mesh(geometry, this.materials.solid);
      mesh.castShadow = true;
      this.fittings.push(mesh);
    }
    this.light?.dispose();
    this.light = equipment.grow_lights ? lampLight(this.dome, equipment.grow_lights) : null;
    if (equipment.irrigation) this.fittings.push(spray(this.dome, equipment.irrigation, this.pixels));
    this.hold(...this.fittings);
    if (this.fittings.length > 0) this.group.add(...this.fittings);
    this.show();
    return true;
  }

  private drop(object: THREE.Object3D): void {
    this.group.remove(object);
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
      object.geometry.dispose();
      if (!Object.values(this.materials).includes(object.material)) (object.material as THREE.Material).dispose();
    }
  }

  dispose(): void {
    this.dropSimple();
    this.light?.dispose();
    [...this.fittings, ...this.seasonal].forEach((o) => this.drop(o));
    this.owned.forEach((o) => o.dispose());
  }
}

