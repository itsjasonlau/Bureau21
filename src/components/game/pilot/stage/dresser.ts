/** Puts worn gear on a pilot: fitted pieces share the pilot's skeleton, weapons hang in the right hand. */
import * as THREE from "three";
import type { ArmModel, ArmRecipe, Outfit, Paint, WearPiece, WearRecipe } from "@/lib/wardrobe/types";
import { field, light, surface } from "./finishes";
import { coveredTriangles, type Cover } from "./under-armour";

const SKINS = ["main", "trim", "glow", "field"] as const;
type Skin = (typeof SKINS)[number];

/** Pieces that cover the chest hide the pilot's own poncho, scarf or back gear; long ones hide the apron and coat too. */
const COVERS_CHEST: ReadonlySet<WearPiece> = new Set(["vest", "plate", "jacket", "chitin", "suit", "coat", "mantle", "cape", "harness", "exo", "pack", "thrusters"]);
const COVERS_HIPS: ReadonlySet<WearPiece> = new Set(["suit", "coat", "tassets", "exo"]);
/** These replace the coloured yoke over the shoulders. */
const COVERS_YOKE: ReadonlySet<WearPiece> = new Set(["jacket", "coat", "suit", "mantle"]);

/** Where the palm closes, measured from the wrist, and how the hand lies at rest. Same as the garden tools. */
const GRIP = { at: [-0.0389, -0.0813, 0] as const, turn: Math.PI / 4 };
/** Slung across the back while the hands are busy. */
const STOWED = { at: [0.03, 0.06, -0.245] as const, turn: [Math.PI / 2, 0.62, 0] as const };

export type Hold = "hold-low" | "hold-staff" | "hold-rest" | "hold-port" | "hold-fist";
const HOLDS: Record<ArmModel, Hold> = {
  baton: "hold-low", knife: "hold-low", whip: "hold-low", flail: "hold-low",
  lance: "hold-staff", staff: "hold-staff", hammer: "hold-rest", scythe: "hold-staff",
  sword: "hold-rest",
  pistol: "hold-port", smg: "hold-port", rifle: "hold-port", cannon: "hold-port", mortar: "hold-port",
  gauntlet: "hold-fist", claws: "hold-fist",
};
const GUNS: ReadonlySet<ArmModel> = new Set(["pistol", "smg", "rifle", "cannon", "mortar"]);

export const holdOf = (weapon: ArmRecipe | null): Hold | "idle" => (weapon ? HOLDS[weapon.model] : "idle");

function paint(skin: Skin, look: Paint): THREE.Material {
  if (skin === "glow") return light(look.glow);
  if (skin === "field") return field(look.glow);
  return skin === "main" ? surface(look.finish, look.main) : surface(look.trimFinish, look.trim);
}

export class Dresser {
  private worn: THREE.Object3D[] = [];
  private materials: THREE.Material[] = [];
  private readonly whole = new Map<THREE.Mesh, THREE.BufferGeometry>();

  /** `room` is what polished gear mirrors, for scenes that have no surroundings of their own. */
  constructor(private readonly pilot: THREE.Object3D, private readonly slug: string, private readonly wardrobe: THREE.Object3D, private readonly room: THREE.Texture | null = null) {}

  wear(outfit: Outfit, options: { stowed?: boolean } = {}): void {
    this.strip();
    const worn = [outfit.armor, outfit.shield, outfit.engine].filter((w): w is WearRecipe => w !== null);
    for (const look of worn) {
      const materials = new Map<Skin, THREE.Material>();
      for (const piece of look.pieces) this.putOn(`wear-${piece}`, look, materials, (mesh) => this.fit(mesh));
    }
    if (outfit.weapon) this.arm(outfit.weapon, options.stowed ?? false);
    this.cover(new Set(worn.flatMap((w) => w.pieces)));
  }

  /** Every mesh the gear is made of. */
  get parts(): THREE.Mesh[] {
    const all = new Set<THREE.Mesh>();
    for (const o of this.worn) o.traverse((c) => { if (c instanceof THREE.Mesh) all.add(c); });
    return [...all];
  }

  private putOn(name: string, look: Paint, materials: Map<Skin, THREE.Material>, place: (mesh: THREE.Mesh) => THREE.Object3D): void {
    for (const skin of SKINS) {
      const model = this.wardrobe.getObjectByName(`${name}_${skin}`);
      if (!(model instanceof THREE.Mesh)) continue;
      const material = materials.get(skin) ?? paint(skin, look);
      if (!materials.has(skin)) {
        if (material instanceof THREE.MeshStandardMaterial) material.envMap = this.room;
        materials.set(skin, material);
        this.materials.push(material);
      }
      const mesh = place(model);
      mesh.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.material = material;
        o.castShadow = skin !== "field";
        o.receiveShadow = skin !== "field";
        o.frustumCulled = false;
      });
      this.worn.push(mesh);
    }
  }

  /** The same geometry on this pilot's bones. */
  private fit(model: THREE.Mesh): THREE.Object3D {
    if (!(model instanceof THREE.SkinnedMesh)) throw new Error(`${model.name} has no skeleton`);
    const bones = model.skeleton.bones.map((b) => this.pilot.getObjectByName(b.name) as THREE.Bone);
    const mesh = new THREE.SkinnedMesh(model.geometry, model.material);
    mesh.name = model.name;
    this.pilot.add(mesh);
    mesh.bind(new THREE.Skeleton(bones, model.skeleton.boneInverses), model.bindMatrix);
    return mesh;
  }

  private arm(look: ArmRecipe, isStowed: boolean): void {
    const holder = new THREE.Group();
    holder.name = "held";
    const size = look.size ?? 1;
    const long = size * (look.stretch ?? 1);
    // Guns are stored with the barrel along -x, everything else along +z.
    holder.scale.set(GUNS.has(look.model) ? long : size, size, GUNS.has(look.model) ? size : long);
    if (isStowed) {
      holder.position.set(...STOWED.at);
      holder.rotation.set(...STOWED.turn);
      if (GUNS.has(look.model)) holder.rotateY(Math.PI / 2);
    } else {
      holder.position.set(...GRIP.at);
      holder.rotation.z = GRIP.turn;
    }
    this.pilot.getObjectByName(isStowed ? "chest" : "handR")?.add(holder);
    this.worn.push(holder);
    this.putOn(`arm-${look.model}`, look, new Map(), (model) => {
      const mesh = model.clone();
      holder.add(mesh);
      return mesh;
    });
  }

  /** Hides what the gear would cut through. */
  private cover(pieces: ReadonlySet<WearPiece>): void {
    const has = (set: ReadonlySet<WearPiece>) => [...pieces].some((p) => set.has(p));
    const yoke = this.pilot.getObjectByName(`${this.slug}-yoke`);
    if (yoke) yoke.visible = !has(COVERS_YOKE);
    const cover: Cover = { chest: has(COVERS_CHEST), hips: has(COVERS_HIPS) };
    if (!cover.chest && !cover.hips) return;
    for (const name of ["gear", "glow"] as const) {
      const mesh = this.pilot.getObjectByName(`${this.slug}-${name}`);
      if (!(mesh instanceof THREE.SkinnedMesh)) continue;
      const { geometry } = mesh;
      this.whole.set(mesh, geometry);
      // A second list of triangles over the same corners: other pilots on the page share the first one.
      const open = new THREE.BufferGeometry();
      for (const key of Object.keys(geometry.attributes)) open.setAttribute(key, geometry.getAttribute(key));
      mesh.geometry = open.setIndex(coveredTriangles(mesh, cover, name === "glow"));
    }
  }

  strip(): void {
    for (const o of this.worn) {
      o.removeFromParent();
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    }
    this.materials.forEach((m) => m.dispose());
    this.whole.forEach((geometry, mesh) => {
      // Other pilots still draw from the shared corners, so only the list of triangles is freed.
      for (const key of Object.keys(mesh.geometry.attributes)) mesh.geometry.deleteAttribute(key);
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    });
    this.whole.clear();
    const yoke = this.pilot.getObjectByName(`${this.slug}-yoke`);
    if (yoke) yoke.visible = true;
    [this.worn, this.materials] = [[], []];
  }
}
