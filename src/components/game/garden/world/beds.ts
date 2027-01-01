/** Every bed and every crop in the garden, drawn as a few instanced batches. */
import * as THREE from "three";
import { CROPS } from "@/lib/hydroponics/config";
import { growthProgress, stageOf, withinStage, type GrowthStage } from "@/lib/garden/growth";
import { BED_SIZE, domeFor } from "@/lib/garden/layout";
import type { HydroponicsGameState, PlotState } from "@/lib/hydroponics/types";
import { block, box, cylinder, finish, merge, noise, pose, rng } from "./geo";
import { createMaterial, glowTexture } from "./materials";
import { cropLook, plantGeometry } from "./plants";

const MAX_BEDS = 200;
/** One large plant and smaller ones in the corners, so a ripe bed is full to its edges. */
const COMPANIONS: readonly (readonly [number, number, number])[] = [[-0.84, 0.8, 0.56], [0.86, 0.74, 0.62], [0.8, -0.82, 0.52]];
const MAX_PLANTS = MAX_BEDS * (COMPANIONS.length + 1);
const SHADE_SIZE = 5.4;
const POOL_SIZE = 6.6;
const PLANT_WIDTH = 1.22;
const PLANT_HEIGHT = 1.42;
const FAR_GROWTH = 0.5;
const SOIL_TOP = 0.5;
const POP_SECONDS = 0.55;

export interface BedVisual {
  plot: PlotState;
  x: number;
  z: number;
  phase: number;
  soil: number;
  /** Hidden until the pilot has planted it. */
  waiting: boolean;
  /** Seconds since its look last changed, drives the springy pop. */
  popAge: number;
  stage: GrowthStage;
}

interface Batch { mesh: THREE.InstancedMesh; state: THREE.InstancedBufferAttribute }

function bedGeometry(lamp: boolean): THREE.BufferGeometry {
  const trim = lamp ? "#ece7da" : "#d98a5b";
  const dark = lamp ? "#7c8b92" : "#a85f3d";
  const s = BED_SIZE;
  const parts = [block(s, 0.34, s, 0.16, { color: dark }).translate(0, 0.08, 0)];
  for (const side of [-1, 1]) {
    parts.push(block(s + 0.1, 0.2, 0.2, 0.06, { color: trim }).translate(0, 0.38, side * (s / 2 - 0.06)));
    parts.push(block(0.2, 0.2, s - 0.2, 0.06, { color: trim }).translate(side * (s / 2 - 0.06), 0.38, 0));
    parts.push(box(s * 0.62, 0.05, 0.03, { color: lamp ? "#5ff3e4" : "#ffd27a", glow: 1 }).translate(0, 0.28, side * (s / 2 + 0.005)));
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    parts.push(cylinder(0.15, 0.17, 0.5, { color: trim }, 8).translate((x * (s - 0.1)) / 2, 0.36, (z * (s - 0.1)) / 2));
  }
  const soil = new THREE.PlaneGeometry(s - 0.3, s - 0.3, 14, 14).rotateX(-Math.PI / 2);
  const pos = soil.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const edge = 1 - Math.max(Math.abs(x), Math.abs(z)) / (s / 2);
    pos.setY(i, SOIL_TOP - 0.06 + Math.min(1, edge * 4) * (0.05 + 0.05 * Math.sin(z * 11) + noise(x * 5, z * 5) * 0.05));
  }
  soil.computeVertexNormals();
  const [pit, crumb] = [new THREE.Color("#5b3526"), new THREE.Color("#9a6242")];
  parts.push(finish(soil, { color: (x, y, z) => pit.clone().lerp(crumb, THREE.MathUtils.clamp((y - SOIL_TOP + 0.03) * 8 + noise(x * 9, z * 9) * 0.4, 0, 1)) }));
  return merge(parts);
}

/** Bark, moss and little caps round the edge: what rich soil looks like. */
function mulchGeometry(): THREE.BufferGeometry {
  const random = rng(5);
  const wide = BED_SIZE / 2.2;
  return merge(Array.from({ length: 22 }, (_, i) => {
    const side = i % 4;
    const along = (random() - 0.5) * 1.6;
    const inset = 0.74 + random() * 0.12;
    const [x, z] = side === 0 ? [along, inset] : side === 1 ? [along, -inset] : side === 2 ? [inset, along] : [-inset, along];
    const cap = i % 3 === 0;
    const g = cap
      ? finish(new THREE.SphereGeometry(0.08, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), { color: "#ffe08a", glow: 0.7 })
      : finish(new THREE.DodecahedronGeometry(0.085), { color: random() > 0.5 ? "#4fae5d" : "#3a2018" });
    return pose(g, { at: [x * wide, SOIL_TOP + 0.03, z * wide], turn: [0, random() * 3, 0], scale: 0.8 + random() * 0.6 });
  }));
}

function roundedSquare<T extends THREE.Path>(path: T, half: number, corner: number): T {
  const inner = half - corner;
  path.moveTo(half, -inner);
  path.absarc(inner, inner, corner, 0, Math.PI / 2, false);
  path.absarc(-inner, inner, corner, Math.PI / 2, Math.PI, false);
  path.absarc(-inner, -inner, corner, Math.PI, Math.PI * 1.5, false);
  path.absarc(inner, -inner, corner, Math.PI * 1.5, Math.PI * 2, false);
  return path;
}

function spring(age: number): number {
  if (age >= POP_SECONDS) return 1;
  const t = age / POP_SECONDS;
  return 1 - Math.exp(-5.5 * t) * Math.cos(t * 13);
}

const INVITE = "#ffcf5a";

export class Beds {
  readonly group = new THREE.Group();
  readonly visuals = new Map<string, BedVisual>();
  /** Bed under the pointer, and beds a seed could go into. */
  hovered: string | null = null;
  inviting: ReadonlySet<string> = new Set();

  private readonly batches = new Map<string, Batch>();
  private readonly still = createMaterial({ instanced: true });
  private readonly living = createMaterial({ instanced: true, doubleSided: true });
  private readonly glow = glowTexture();
  private readonly halos: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly shades: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly pools: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly rings: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly matrix = new THREE.Matrix4();
  private readonly place = new THREE.Object3D();

  constructor() {
    const halo = new THREE.BufferGeometry();
    halo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_BEDS * 3), 3));
    halo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_BEDS * 3), 3));
    this.halos = new THREE.Points(halo, new THREE.PointsMaterial({
      map: this.glow, size: 5.4, vertexColors: true, transparent: true, opacity: 0.68, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 3;
    const ring = roundedSquare(new THREE.Shape(), BED_SIZE / 2 + 0.19, 0.3);
    ring.holes.push(roundedSquare(new THREE.Path(), BED_SIZE / 2 + 0.05, 0.2));
    this.rings = new THREE.InstancedMesh(
      new THREE.ShapeGeometry(ring, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fff2b8", transparent: true, opacity: 0.9, depthWrite: false }), MAX_BEDS);
    this.rings.frustumCulled = false;
    this.rings.renderOrder = 2;
    this.shades = this.softPatch({ color: "#0c2a1c", opacity: 0.85 });
    this.pools = this.softPatch({ color: "#ffffff", opacity: 0.75, blending: THREE.AdditiveBlending });
    this.group.add(this.halos, this.rings, this.shades, this.pools);
  }

  /** Round soft patches on the ground: dark ones settle the beds, bright ones are light from ripe plants. */
  private softPatch(look: THREE.MeshBasicMaterialParameters): THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glow, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...look }), MAX_BEDS);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return mesh;
  }

  /** Reads the save. Returns what changed so the world can react to it. */
  sync(state: HydroponicsGameState, now: number): { planted: BedVisual[]; emptied: { bed: BedVisual; plot: PlotState }[] } {
    const planted: BedVisual[] = [];
    const emptied: { bed: BedVisual; plot: PlotState }[] = [];
    // A purchase the server refused takes its beds away again.
    const owned = new Set(state.properties.map((p) => p.id));
    for (const [id, bed] of this.visuals) if (!owned.has(bed.plot.propertyId)) this.visuals.delete(id);
    for (const property of state.properties) {
      const dome = domeFor(property.id);
      property.plots.forEach((plot, i) => {
        const spot = dome.beds[i];
        const before = this.visuals.get(plot.id);
        const stage = stageOf(growthProgress(plot, now));
        const soil = property.equipment.soil ?? 0;
        if (!before) {
          this.visuals.set(plot.id, { plot, x: spot.x, z: spot.z, phase: i * 1.7 + dome.tier, soil, waiting: false, popAge: POP_SECONDS, stage });
          return;
        }
        const old = before.plot;
        Object.assign(before, { plot, soil });
        if (!old.cropId && plot.cropId) {
          Object.assign(before, { stage, popAge: 0 });
          planted.push(before);
        } else if (old.cropId && !plot.cropId) {
          emptied.push({ bed: before, plot: old });
        }
      });
    }
    return { planted, emptied };
  }

  private batch(key: string, geometry: () => THREE.BufferGeometry, material: THREE.Material, shadow: boolean): Batch {
    const ready = this.batches.get(key);
    if (ready) return ready;
    // Share the vertex data but give each batch its own per-plant state.
    const shape = new THREE.InstancedBufferGeometry();
    const source = geometry();
    shape.index = source.index;
    for (const name of Object.keys(source.attributes)) shape.setAttribute(name, source.attributes[name]);
    const state = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PLANTS * 4), 4);
    state.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute("iState", state);
    const mesh = new THREE.InstancedMesh(shape, material, MAX_PLANTS);
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.count = 0;
    this.group.add(mesh);
    const made = { mesh, state };
    this.batches.set(key, made);
    return made;
  }

  private add(batch: Batch, x: number, y: number, z: number, scale: THREE.Vector3Tuple, turn: number, state: readonly [number, number, number]): void {
    this.place.position.set(x, y, z);
    this.place.rotation.set(0, turn, 0);
    this.place.scale.set(...scale);
    this.place.updateMatrix();
    const i = batch.mesh.count++;
    batch.mesh.setMatrixAt(i, this.place.matrix);
    batch.state.setXYZW(i, state[0], state[1], state[2], 0);
  }

  /** `near` runs from 0 to 1 and fills in the smaller plants as the camera comes closer.
   *  True while something is still springing or a stage just changed, so the caller keeps drawing. */
  update(now: number, dt: number, time: number, near: number, isVisible: (propertyId: string) => boolean): { busy: boolean; grew: BedVisual[] } {
    this.batches.forEach((b) => { b.mesh.count = 0; });
    const grew: BedVisual[] = [];
    let busy = false;
    let halos = 0;
    let rings = 0;
    let shades = 0;
    let pools = 0;
    const haloAt = this.halos.geometry.attributes.position as THREE.BufferAttribute;
    const haloColor = this.halos.geometry.attributes.color as THREE.BufferAttribute;
    const light = new THREE.Color();

    for (const bed of this.visuals.values()) {
      const { plot } = bed;
      const progress = growthProgress(plot, now);
      const stage = stageOf(progress);
      if (plot.cropId && stage !== bed.stage) {
        Object.assign(bed, { stage, popAge: 0 });
        if (!bed.waiting) grew.push(bed);
      }
      bed.popAge += bed.waiting ? 0 : dt;
      if (!isVisible(plot.propertyId)) continue;
      this.shades.setMatrixAt(shades++, this.matrix.makeScale(SHADE_SIZE, 1, SHADE_SIZE).setPosition(bed.x + 0.16, 0.17, bed.z + 0.1));
      const lamp = plot.plotType === "indoor";
      const invited = this.inviting.has(plot.id) || bed.waiting;
      const beat = invited ? 0.5 + Math.sin(time * 3.4) * 0.5 : 0;
      const hover = (this.hovered === plot.id ? 1.16 : 1) + (invited ? 0.3 + beat * 0.35 : 0);
      this.add(this.batch(lamp ? "lamp" : "sun", () => bedGeometry(lamp), this.still, true), bed.x, 0, bed.z, [1, 1, 1], 0, [0, 1, hover]);
      if (bed.soil > 0) {
        const s = 0.9 + bed.soil * 0.1;
        this.add(this.batch("mulch", mulchGeometry, this.still, false), bed.x, 0, bed.z, [1, s, 1], bed.phase > 3 ? Math.PI : 0, [0, 0.3 + bed.soil * 0.35, 1]);
      }
      if (invited || this.hovered === plot.id) {
        const size = 1 + beat * 0.07;
        this.rings.setMatrixAt(rings++, this.matrix.makeScale(size, 1, size).setPosition(bed.x, 0.2, bed.z));
      }
      if (invited && (!plot.cropId || bed.waiting)) {
        haloAt.setXYZ(halos, bed.x, SOIL_TOP + 0.25, bed.z);
        light.set(INVITE).multiplyScalar(0.55 + beat * 0.5);
        haloColor.setXYZ(halos++, light.r, light.g, light.b);
      }
      if (!plot.cropId || bed.waiting) continue;

      if (bed.popAge < POP_SECONDS) busy = true;
      const pop = spring(bed.popAge);
      const size = (0.82 + withinStage(progress) * 0.18) * (stage === 3 ? 1.06 : 1);
      const squash = 1 + (1 - pop) * 0.5;
      const ripe = stage === 3;
      const pulse = ripe ? 0.95 + Math.sin(time * 2.2 + bed.phase) * 0.35 : 0.35;
      const batch = this.batch(`${plot.cropId}:${stage}`, () => plantGeometry(plot.cropId ?? "", stage), this.living, true);
      // From far away one larger plant stands in for the whole clump.
      const far = 1 + (1 - near) * FAR_GROWTH;
      const [wide, tall] = [size * pop * squash * PLANT_WIDTH * far, size * pop * PLANT_HEIGHT * far];
      const turn = (bed.phase * 0.37) % 0.9 - 0.4;
      this.add(batch, bed.x, SOIL_TOP, bed.z, [wide, tall, wide], turn, [bed.phase, pulse, hover]);
      if (stage > 0 && near > 0) {
        COMPANIONS.forEach(([dx, dz, share], i) => {
          const s = share * near;
          this.add(batch, bed.x + dx, SOIL_TOP, bed.z + dz, [wide * s, tall * s, wide * s], turn + 1.9 * (i + 1), [bed.phase + i * 1.3, pulse, hover * 0.94]);
        });
      }
      if (ripe) {
        const look = cropLook(plot.cropId);
        haloAt.setXYZ(halos, bed.x, SOIL_TOP + look.heart, bed.z);
        light.set(look.light).multiplyScalar(0.5 + pulse * 0.35);
        haloColor.setXYZ(halos++, light.r, light.g, light.b);
        this.pools.setColorAt(pools, light.multiplyScalar(0.62));
        this.pools.setMatrixAt(pools++, this.matrix.makeScale(POOL_SIZE, 1, POOL_SIZE).setPosition(bed.x, 0.19, bed.z));
      }
    }
    for (const { mesh, state } of this.batches.values()) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      state.needsUpdate = true;
    }
    this.halos.geometry.setDrawRange(0, halos);
    haloAt.needsUpdate = true;
    haloColor.needsUpdate = true;
    for (const [mesh, count] of [[this.shades, shades], [this.pools, pools]] as const) {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.rings.count = rings;
    this.rings.visible = rings > 0;
    this.rings.instanceMatrix.needsUpdate = true;
    return { busy, grew };
  }

  /** The bed at a point on the ground, with a little forgiveness for fingers. */
  at(x: number, z: number, slack: number): BedVisual | null {
    let best: BedVisual | null = null;
    let nearest = BED_SIZE / 2 + slack;
    for (const bed of this.visuals.values()) {
      const d = Math.max(Math.abs(bed.x - x), Math.abs(bed.z - z));
      if (d < nearest) { nearest = d; best = bed; }
    }
    return best;
  }

  dispose(): void {
    this.batches.forEach(({ mesh }) => { mesh.geometry.dispose(); mesh.dispose(); });
    this.halos.geometry.dispose();
    this.halos.material.dispose();
    for (const mesh of [this.shades, this.pools]) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
    this.rings.geometry.dispose();
    this.rings.material.dispose();
    this.rings.dispose();
    this.still.dispose();
    this.living.dispose();
    this.glow.dispose();
  }
}

export const CROP_IDS = CROPS.map((c) => c.id);
