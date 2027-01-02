/** Shapes in wardrobe.glb that are worn on the body. */
export type WearPiece =
  | "vest" | "plate" | "jacket" | "harness" | "chitin" | "suit" | "pads" | "heavy" | "bracers" | "greaves" | "tassets"
  | "exo" | "coat" | "cape" | "mantle" | "pack" | "shards" | "ring" | "panels" | "spores" | "shield" | "thrusters";

/** Shapes in wardrobe.glb that are held in the hand. */
export type ArmModel =
  | "baton" | "pistol" | "knife" | "sword" | "rifle" | "smg" | "cannon" | "lance" | "staff" | "hammer" | "whip" | "flail"
  | "scythe" | "gauntlet" | "claws" | "mortar";

/** How a surface takes the light. Steel, chrome, ceramic, shell and void mirror the room. */
export type Finish = "cloth" | "leather" | "matte" | "steel" | "chrome" | "ceramic" | "shell" | "void";

export interface Paint {
  main: string;
  trim: string;
  glow: string;
  finish: Finish;
  trimFinish: Finish;
}

export interface WearRecipe extends Paint { pieces: readonly WearPiece[] }

export interface ArmRecipe extends Paint {
  model: ArmModel;
  /** Length along the barrel or blade, against the drawn model. */
  stretch?: number;
  /** Overall size, against the drawn model. */
  size?: number;
}

/** What one pilot has on. */
export interface Outfit {
  armor: WearRecipe | null;
  weapon: ArmRecipe | null;
  shield: WearRecipe | null;
  engine: WearRecipe | null;
}

export type OutfitSlot = keyof Outfit;

/** The part of an inventory row that decides how it looks. */
export interface WornItem { name: string; type: string; equipped: boolean }
