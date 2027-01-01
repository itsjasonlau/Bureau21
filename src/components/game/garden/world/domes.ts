/** One glass dome and everything in it that is not a crop. */
import * as THREE from "three";
import { PROPERTIES } from "@/lib/hydroponics/config";
import { CAMERA_YAW, domeFor, DOMES, MARKET_PAD, type DomeSpot } from "@/lib/garden/layout";
import { LAMP_LOOK, SEASON_LOOKS, air, moths, type SeasonLook } from "./ambient";
import { fittingsGeometry, lampLight, spray } from "./fittings";
import { createGlass } from "./glass";
import { GREEN_KINDS, greenModel, scatter, type GreenKind } from "./greenery";
import { haze } from "./haze";
import { landmarkModel, landmarksFor, pieceSpot, signSpot, type Landmark } from "./landmarks";
import type { Signs } from "./signs";
import { themeFor, type Theme } from "./themes";
import { createMaterial } from "./materials";
import { bridgeAngles, bridgeBetween, deckGeometry, groundGeometry, pathGeometry } from "./structure";

const WAKE_SECONDS = 2.6;
const GHOST = "#67d8ff";

export type DomeMode = "alive" | "cold";

interface Materials { solid: THREE.Material; cold: THREE.Material }

/** Bridges leave towards the parent, the children and, for the first dome, the market pad. */
export function doorsOf(dome: DomeSpot): number[] {
  const linked = DOMES.filter((d) => d.parentId === dome.propertyId);
  const around = [...linked, ...(dome.parentId ? [domeFor(dome.parentId)] : []), ...(dome.tier === 1 ? [MARKET_PAD] : [])];
  return bridgeAngles(dome, around);
}

function isSunlit(dome: DomeSpot): boolean {
  return PROPERTIES.find((p) => p.id === dome.propertyId)?.type !== "indoor";
}

export class DomeView {
  readonly group = new THREE.Group();
  readonly landmarks: Landmark[];
  private readonly greens = new THREE.Group();
  private readonly owned: (THREE.BufferGeometry | THREE.Material | THREE.InstancedMesh)[] = [];
  private readonly glass: ReturnType<typeof createGlass>;
  private fittings: THREE.Object3D[] = [];
  private fittingsKey = "";
  private seasonId = "";
  private seasonal: THREE.Object3D[] = [];
  private wake = WAKE_SECONDS;
  private ground: THREE.MeshLambertMaterial | null = null;
  private leaves: THREE.MeshLambertMaterial | null = null;
  private petals: THREE.MeshLambertMaterial | null = null;
  private readonly theme: Theme;

  constructor(readonly dome: DomeSpot, readonly mode: DomeMode, private readonly materials: Materials, private readonly pixels: { value: number }, signs: Signs) {
    this.theme = themeFor(dome.tier);
    const cold = mode === "cold";
    const doors = doorsOf(dome);
    this.landmarks = cold ? [] : landmarksFor(dome, doors);
    this.group.position.set(dome.x, 0, dome.z);
    this.glass = createGlass(dome.radius, cold);
    this.owned.push(this.glass.material);
    this.group.add(this.glass);
    this.addMesh(deckGeometry(dome.radius, dome.tier * 13, this.theme), cold ? materials.cold : materials.solid, true);
    this.ground = createMaterial({ cold });
    this.owned.push(this.ground);
    this.addMesh(groundGeometry(dome, this.theme), this.ground, false);
    this.addMesh(pathGeometry(dome), cold ? materials.cold : materials.solid, false);
    if (dome.parentId) {
      const bridge = bridgeBetween(domeFor(dome.parentId), dome).translate(-dome.x, 0, -dome.z);
      this.addMesh(bridge, cold ? materials.cold : materials.solid, true);
    }
    if (cold) this.addGhostBeds();
    this.addPiece(doors, cold);
    if (!cold) {
      const at = signSpot(dome, doors, this.landmarks);
      const sign = signs.build(dome.tier, materials.solid);
      sign.position.set(at.x - dome.x, 0.1, at.z - dome.z);
      this.group.add(sign);
      const air = haze(dome);
      this.owned.push(...air.owned);
      this.group.add(...air.parts);
    }
    this.addGreens(doors, cold);
    for (const mark of this.landmarks) this.addLandmark(mark);
    this.group.add(this.greens);
  }

  /** The one big thing that makes this dome different from the others. It shows even before it is bought. */
  private addPiece(doors: readonly number[], cold: boolean): void {
    const at = pieceSpot(this.dome, doors);
    const mesh = this.addMesh(this.theme.piece(), cold ? this.materials.cold : this.materials.solid, true);
    mesh.position.set(at.x - this.dome.x, 0.1, at.z - this.dome.z);
    mesh.rotation.y = CAMERA_YAW * 0.8;
    mesh.scale.setScalar(at.scale);
  }

  private addMesh(geometry: THREE.BufferGeometry, material: THREE.Material, castShadow: boolean): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.owned.push(geometry);
    this.group.add(mesh);
    return mesh;
  }

  private addLandmark(mark: Landmark): void {
    if (mark.id === "market") return;
    const mesh = new THREE.Mesh(landmarkModel(mark.id), this.materials.solid);
    mesh.position.set(mark.x - this.dome.x, 0.12, mark.z - this.dome.z);
    mesh.rotation.y = 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  /** Outlines of the beds you would get. */
  private addGhostBeds(): void {
    const shape = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 0.5, 2.2));
    const line = new THREE.LineBasicMaterial({ color: GHOST, transparent: true, opacity: 0.75 });
    const fill = new THREE.MeshBasicMaterial({ color: GHOST, transparent: true, opacity: 0.13, depthWrite: false });
    const face = new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2);
    this.owned.push(shape, line, fill, face);
    for (const b of this.dome.beds) {
      const box = new THREE.LineSegments(shape, line);
      const top = new THREE.Mesh(face, fill);
      box.position.set(b.x - this.dome.x, 0.45, b.z - this.dome.z);
      top.position.set(box.position.x, 0.7, box.position.z);
      this.group.add(box, top);
    }
  }

  private addGreens(doors: readonly number[], cold: boolean): void {
    const spots = scatter(this.dome, [...this.landmarks.map((l) => ({ x: l.x, z: l.z, radius: l.radius })), pieceSpot(this.dome, doors), { ...signSpot(this.dome, doors, this.landmarks), radius: 1.1 }], doors);
    this.leaves = createMaterial({ instanced: true, doubleSided: true, cold });
    this.petals = createMaterial({ instanced: true, doubleSided: true, cold });
    this.owned.push(this.leaves, this.petals);
    const place = new THREE.Object3D();
    for (const kind of GREEN_KINDS) {
      // An empty dome keeps only bare stems and stones.
      const here = spots.filter((s) => s.kind === kind && (!cold || (kind !== "flower" && kind !== "cap" && s.shade < 0.35)));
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
    this.glass.material.uniforms.uFlash.value = Math.sin(Math.PI * t) * 0.9;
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
    this.seasonal.forEach((o) => this.drop(o));
    this.seasonal = [air(this.dome, look, this.pixels), ...(sunlit ? [moths(this.dome)] : [])];
    this.group.add(...this.seasonal);
  }

  /** Returns true when something was added, so the shadows can be redrawn. */
  setEquipment(equipment: Readonly<Record<string, number>>): boolean {
    const key = JSON.stringify(equipment);
    if (key === this.fittingsKey) return false;
    this.fittingsKey = key;
    this.fittings.forEach((o) => this.drop(o));
    this.fittings = [];
    const geometry = fittingsGeometry(this.dome, equipment);
    if (geometry) {
      const mesh = new THREE.Mesh(geometry, this.materials.solid);
      mesh.castShadow = true;
      this.fittings.push(mesh);
    }
    if (equipment.grow_lights) this.fittings.push(lampLight(this.dome, equipment.grow_lights));
    if (equipment.irrigation) this.fittings.push(spray(this.dome, equipment.irrigation, this.pixels));
    if (this.fittings.length > 0) this.group.add(...this.fittings);
    return true;
  }

  private drop(object: THREE.Object3D): void {
    this.group.remove(object);
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
      object.geometry.dispose();
      if (object.material !== this.materials.solid) (object.material as THREE.Material).dispose();
    }
  }

  dispose(): void {
    [...this.fittings, ...this.seasonal].forEach((o) => this.drop(o));
    this.owned.forEach((o) => o.dispose());
  }
}

export type { GreenKind };
