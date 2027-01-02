import { SALVAGE_PRICES } from "./balance";
import { hktDateKey, hktDayNumber } from "./hkt";
import { ITEM_TEMPLATES, type ItemTemplate } from "./item-data";

export type SalvageTier = keyof typeof SALVAGE_PRICES;

export interface SalvageItem extends Pick<ItemTemplate, "name" | "type" | "bonusType" | "bonusAmt"> {
  tier: SalvageTier;
  price: (typeof SALVAGE_PRICES)[SalvageTier];
}

export interface SalvageOffer {
  /** HKT calendar day, "YYYY-MM-DD". */
  day: string;
  items: SalvageItem[];
}

const TIERS: readonly SalvageTier[] = [1, 2, 3];

/** Today's three wrecks: one item of each tier, the same for everyone all HKT day. */
export function salvageOffer(now: Date): SalvageOffer {
  const dayNumber = hktDayNumber(now);
  const items = TIERS.map((tier, offset) => {
    const pool = ITEM_TEMPLATES.filter((template) => template.tier === tier);
    const { name, type, bonusType, bonusAmt } = pool[(dayNumber + offset) % pool.length];
    return { name, type, tier, bonusType, bonusAmt, price: SALVAGE_PRICES[tier] };
  });
  return { day: hktDateKey(now), items };
}
