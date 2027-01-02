import { ARMOR_LOOKS } from "./armor-looks";
import type { ArmRecipe, Finish, Outfit, WearRecipe, WornItem } from "./types";
import { LOOT_WEAPON_LOOKS, WEAPON_LOOKS } from "./weapon-looks";

const wear = (piece: "shield" | "thrusters", main: string, trim: string, glow: string, finish: Finish): WearRecipe =>
  ({ pieces: [piece], main, trim, glow, finish, trimFinish: "steel" });

const SHIELD_LOOKS: Readonly<Record<string, WearRecipe>> = {
  "Ablative Plating Mk I": wear("shield", "#7f8a94", "#3a4046", "#ffb35c", "steel"),
  "Reactive Shell Mk II": wear("shield", "#2f6d99", "#d5dde3", "#58d4ff", "steel"),
  "Void Aegis Mk III": wear("shield", "#1a1228", "#e0ac2b", "#ffc247", "void"),
};

const ENGINE_LOOKS: Readonly<Record<string, WearRecipe>> = {
  "Ion Thruster Mk I": wear("thrusters", "#7f8a94", "#3a4046", "#7fe3ff", "steel"),
  "Plasma Drive Mk II": wear("thrusters", "#2f6d99", "#d5dde3", "#58a8ff", "steel"),
  "Quantum Slipstream Mk III": wear("thrusters", "#e0ac2b", "#2a2140", "#ffe08a", "chrome"),
};

export const BARE: Outfit = { armor: null, weapon: null, shield: null, engine: null };

const armLook = (name: string): ArmRecipe | null => WEAPON_LOOKS[name] ?? LOOT_WEAPON_LOOKS[name] ?? null;

/** Puts one item on, by its catalogue name. An item with no look, such as a card, changes nothing. */
export function withItem(outfit: Outfit, item: Pick<WornItem, "name" | "type">): Outfit {
  const look = lookOf(item);
  return look ? { ...outfit, ...look } : outfit;
}

/** The slot an item fills and how it looks there, or null when it cannot be seen. */
export function lookOf({ name, type }: Pick<WornItem, "name" | "type">): Partial<Outfit> | null {
  if (type === "armor") return ARMOR_LOOKS[name] ? { armor: ARMOR_LOOKS[name] } : null;
  if (type === "weapon") return armLook(name) ? { weapon: armLook(name) } : null;
  if (type === "shield") return SHIELD_LOOKS[name] ? { shield: SHIELD_LOOKS[name] } : null;
  if (type === "engine") return ENGINE_LOOKS[name] ? { engine: ENGINE_LOOKS[name] } : null;
  return null;
}

/** Everything a pilot has equipped. Like the fight rules, the first equipped item of a type counts. */
export function outfitOf(items: readonly WornItem[]): Outfit {
  return items.filter((i) => i.equipped).reduceRight(withItem, BARE);
}

/** What anyone may see of a pilot's gear: the names of the equipped pieces. */
export function wornBy(items: readonly WornItem[]): WornItem[] {
  return items.filter((i) => i.equipped).map(({ name, type }) => ({ name, type, equipped: true }));
}
