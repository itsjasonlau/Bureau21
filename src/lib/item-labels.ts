import { findEquipment } from "@/lib/equipment-data";
import { TIER_LABELS } from "@/lib/item-data";

/**
 * Tier wording for an item a pilot holds. Vendor gear and field gadgets both
 * store a tier number, but on different scales: tier 3 is Blue clearance for a
 * vendor rifle and Legendary for a gadget.
 */
export function itemTierLabel(item: { name: string; type: string; tier: number }): string {
  const equipment = findEquipment(item.name);
  if (equipment && equipment.slot === item.type) {
    return `${equipment.tier.charAt(0)}${equipment.tier.slice(1).toLowerCase()} clearance`;
  }
  return TIER_LABELS[item.tier] ?? `Tier ${item.tier}`;
}
