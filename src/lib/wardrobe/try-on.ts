import { calculateATK, calculateDEF, getCombatBonuses } from "@/lib/constants";
import type { WornItem } from "./types";

export interface GearItem extends WornItem {
  id: string;
  tier: number;
  bonusType: string;
  bonusAmt: number;
}

/** What a pilot brings to a fight before gear. */
export interface FightBase { strength: number; atkSplit: number }

export interface FightNumbers { atk: number; def: number }

/** The same rules the fight uses. */
export function fightNumbers({ strength, atkSplit }: FightBase, items: readonly GearItem[]): FightNumbers {
  const { weaponBonus, armorBonus } = getCombatBonuses([...items]);
  return { atk: calculateATK(strength, atkSplit, weaponBonus), def: calculateDEF(strength, atkSplit, armorBonus) };
}

/** The items as they would be with this one on. Whatever filled its slot comes off. */
export function tryOn(items: readonly GearItem[], item: GearItem): GearItem[] {
  const others = items
    .filter((i) => i.id !== item.id)
    .map((i) => (i.type === item.type && i.equipped ? { ...i, equipped: false } : i));
  return [...others, { ...item, equipped: true }];
}

/** The items as they would be with this one off. */
export function takeOff(items: readonly GearItem[], id: string): GearItem[] {
  return items.map((i) => (i.id === id ? { ...i, equipped: false } : i));
}

/** Gear that goes on the pilot, in the order the slots are shown. Cards and rings are only carried. */
export const GEAR_SLOTS = ["weapon", "armor", "shield", "engine"] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

export const SLOT_NAMES: Record<GearSlot, string> = { weapon: "Weapon", armor: "Armor", shield: "Shield", engine: "Engine" };

export const isWearable = (type: string): type is GearSlot => (GEAR_SLOTS as readonly string[]).includes(type);

/** The equipped item in each slot. */
export function loadout<T extends WornItem>(items: readonly T[]): Record<GearSlot, T | null> {
  const find = (slot: GearSlot) => items.find((i) => i.type === slot && i.equipped) ?? null;
  return { weapon: find("weapon"), armor: find("armor"), shield: find("shield"), engine: find("engine") };
}
