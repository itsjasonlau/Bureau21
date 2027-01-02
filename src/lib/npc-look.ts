import { referenceGear } from "@/lib/fight-pit";
import type { WornItem } from "@/lib/wardrobe/types";

/** The body each computer pilot has. Its gear comes from its level. */
const BODIES: Readonly<Record<string, string>> = {
  "Scrapyard Berserker": "base-orange",
  "Sewer Rat": "base-green",
  "Dock Bruiser": "base-yellow",
  "Pit Veteran": "base-white",
  "Iron Jaw": "base-red",
  "The Reaper": "base-onyx",
  "Voidborn Sentinel": "base-white",
  "Apex Marauder": "base-red",
  "Void Titan": "base-onyx",
};

export function npcSide(name: string, level: number): { callsign: string; slug: string; worn: WornItem[] } {
  return { callsign: name, slug: BODIES[name] ?? "base-red", worn: referenceGear(level) };
}
