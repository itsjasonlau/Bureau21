import { CROPS } from "./config";

/** Player-facing plant name. Crop ids are internal legacy keys, so never fall back to one. */
export function cropDisplayName(cropId: string): string {
  return CROPS.find((c) => c.id === cropId)?.name ?? "Unknown plant";
}

/**
 * Names that saved event logs may still contain, and what to show instead.
 * Longer names come first so "Coca Plant" is matched before the id "coca".
 */
const LEGACY_TERMS: ReadonlyArray<readonly [legacy: string, current: string]> = [
  ["Magic Mushrooms", cropDisplayName("magic_mushrooms")],
  ["Coca Plant", cropDisplayName("coca")],
  ...CROPS.map((crop) => [crop.id, crop.name] as const),
  ["Schwag", "Rough"],
  ["Basement Grow Room", "Lower Deck Garden"],
  ["Converted Bunker", "Shielded Garden Vault"],
  ["Terraced Vineyard", "Terraced Hillside"],
  ["Private Island Plots", "Sky Island Plots"],
  ["Black Site Greenhouse", "Deep Range Greenhouse"],
  ["Wild Strain", "Wild Bloom"],
  ["Black Market Buyer", "Rush Order Buyer"],
];

const LEGACY_LOOKUP: ReadonlyMap<string, string> = new Map(
  LEGACY_TERMS.map(([legacy, current]) => [legacy.toLowerCase(), current])
);
const LEGACY_PATTERN = new RegExp(`\\b(?:${LEGACY_TERMS.map(([legacy]) => legacy).join("|")})\\b`, "gi");

/**
 * Event log text as the player should see it. Saves keep the old wording (so a
 * rollback stays possible); only the displayed text is mapped.
 */
export function displayLogMessage(message: string): string {
  return message.replace(LEGACY_PATTERN, (match) => LEGACY_LOOKUP.get(match.toLowerCase()) ?? match);
}
