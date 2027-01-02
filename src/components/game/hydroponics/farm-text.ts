import { CROPS, PLOT_TYPE_MODS, PROPERTIES, QUALITY_TIERS, STAFF_ROLES, type PropertyDef, type StaffRole, type TechNodeDef } from "@/lib/hydroponics/config";
import { displayLogMessage } from "@/lib/hydroponics/display";
import { getTechEffect, calcWagePerHour } from "@/lib/hydroponics/engine";
import type { HydroponicsGameState, PlotState } from "@/lib/hydroponics/types";
import { seedCost } from "@/lib/garden/predict";

/** Display words only. Nothing here is sent to the server or saved. */

export const percent = (share: number): string => `${Math.round(share * 100)}%`;

export const placeName = (propertyId: string): string => PROPERTIES.find((p) => p.id === propertyId)?.name ?? "Unknown place";

export const gradeName = (tier: number | null): string => QUALITY_TIERS.find((q) => q.tier === (tier ?? 1))?.name ?? "";

const { indoor, outdoor } = PLOT_TYPE_MODS;

export const LIGHT_TEXT: Readonly<Record<PropertyDef["type"], string>> = {
  indoor: `Indoor plots take ${percent(1 - indoor.growthMult)} less time. Seeds cost ${percent(indoor.seedCostMult - 1)} more.`,
  outdoor: `Outdoor plots give ${percent(outdoor.yieldMult - 1)} more but take ${percent(outdoor.growthMult - 1)} longer. Seasons change them too.`,
  mixed: "Half the plots are indoor, half are outdoor.",
};

/** What a place adds on top of its plots. */
export function placeBonus({ growthBonus, qualityBonus }: PropertyDef): string {
  return [
    growthBonus > 0 ? `Plants take ${percent(growthBonus)} less time and give ${percent(growthBonus)} more.` : "",
    qualityBonus > 0 ? "Better odds of a good grade." : "",
  ].filter(Boolean).join(" ");
}

/** What a season does to outdoor plots. */
export function seasonText({ growthMult, yieldMult }: { growthMult: number; yieldMult: number }): string {
  const time = growthMult < 1 ? `${percent(1 - growthMult)} less time` : `${percent(growthMult - 1)} more time`;
  const harvest = yieldMult < 1 ? `give ${percent(1 - yieldMult)} less` : `give ${percent(yieldMult - 1)} more`;
  return `Outdoor plants need ${time} and ${harvest}.`;
}

export const EQUIPMENT_GAIN: Readonly<Record<string, string>> = {
  irrigation: "5% less growing time for each level",
  grow_lights: "Better odds of a good grade with each level",
  soil: "8% bigger harvests for each level",
};

export const ROLE_JOB: Readonly<Record<StaffRole, string>> = {
  gardener: "While you are away, picks each ripe plot once and plants the same crop again. The seeds are free.",
  harvester: "While you are away, picks ripe plots and puts the harvest in your store.",
  botanist: "Gives plants better odds of a good grade when they are planted. More skill helps more.",
  security: "Has nothing to do right now, but is still paid. You can let them go.",
};

/** The engine reads the skill of a botanist only. */
export const isSkillUseful = (role: StaffRole): boolean => role === "botanist";

/** What the server will charge for an hour of someone hired now. It takes the discount at hiring and again at paying. */
export function wageIfHired(role: StaffRole, skillLevel: number, discount: number): number {
  const base = STAFF_ROLES.find((r) => r.role === role)?.baseWagePerHour ?? 0;
  const wagePerHour = Math.round(base * skillLevel * (1 - discount));
  return calcWagePerHour({ id: "", name: "", role, skillLevel, wagePerHour, assignedPropertyId: null }, discount);
}

export const wageDiscountOf = (state: HydroponicsGameState): number => getTechEffect(state.techUnlocked, "wageDiscount");

/** What one step of research adds. Steps of a chain add up. */
export function researchGain({ effect, description }: TechNodeDef): string {
  if (effect.growthReduction) return `${percent(effect.growthReduction)} less growing time`;
  if (effect.yieldBonus) return `${percent(effect.yieldBonus)} bigger harvests`;
  if (effect.qualityBonus) return "Better odds of a good grade";
  if (effect.flatYieldBonus) return `${effect.flatYieldBonus} more from every harvest, before other bonuses`;
  if (effect.storageBonus) return `${percent(effect.storageBonus)} more room in your store`;
  if (effect.wageDiscount) return `${percent(effect.wageDiscount)} lower wages`;
  return description;
}

/** A saved log line without old names or shorthand. */
export function plainLog(message: string): string {
  return displayLogMessage(message).replace(/(\d)× /g, "$1 ").replace(/(\d) cr\b/g, "$1 credits");
}

export interface RefillPlan { cropName: string; count: number; cost: number; needs: number }

/**
 * What "fill the empty plots" will do: the server copies the first crop still
 * growing in this place and plants as many as the pilot can pay for.
 */
export function refillPlan(plots: readonly PlotState[], credits: number): RefillPlan | null {
  const crop = CROPS.find((c) => c.id === plots.find((p) => p.cropId)?.cropId);
  const empty = plots.filter((p) => !p.cropId);
  if (!crop || empty.length === 0) return null;
  const costs = empty.map((plot) => seedCost(crop.id, plot.plotType));
  const paid = costs.reduce((sum, cost) => (sum.cost + cost > credits ? sum : { count: sum.count + 1, cost: sum.cost + cost }), { count: 0, cost: 0 });
  return { cropName: crop.name, ...paid, needs: Math.min(...costs) };
}
