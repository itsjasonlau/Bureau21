import { findEquipment, getClearance } from "@/lib/equipment-data";

/** File name of an item's picture, made from its catalogue name. */
export function pictureSlug(name: string): string {
  return name.toLowerCase().replace(/['.()]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const pictureSrc = (name: string) => `/equipment/gear/${pictureSlug(name)}.webp`;

const LOOT_COLOURS: Record<number, string> = { 1: "#9ca3af", 2: "#38bdf8", 3: "#fbbf24" };
const SPECIAL_COLOUR = "#fcd34d";

/** Colour of an item's clearance or rarity. */
export function itemColour(name: string, type: string, tier: number): string {
  const equipment = findEquipment(name);
  if (equipment) return getClearance(equipment.tier).color;
  return type === "special" ? SPECIAL_COLOUR : (LOOT_COLOURS[tier] ?? LOOT_COLOURS[1]);
}

const LOOT_NAMES: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };

/** The clearance or rarity of an item in words. */
export function itemRank(name: string, type: string, tier: number): string {
  const equipment = findEquipment(name);
  if (equipment) return `${equipment.tier.charAt(0)}${equipment.tier.slice(1).toLowerCase()} clearance`;
  return type === "special" ? "One of a kind" : (LOOT_NAMES[tier] ?? "Common");
}
