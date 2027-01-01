import { HERO_TEMPLATES, type HeroRarity, type HeroTemplate } from "./hero-data";
import { hktDateKey, hktDayNumber } from "./hkt";

/**
 * Today's three mechas. They follow a fixed calendar instead of a draw, so
 * every reload, tab and pilot sees the same set for the whole HKT day.
 * All three share one rarity, so the player chooses what a mecha does.
 */

const SET_SIZE = 3;

const RARITY_BY_CODE = { C: "common", R: "rare", E: "epic", L: "legendary" } as const;

/** One letter per day. The mix matches the old daily pack: 60% C, 28% R, 10% E, 2% L. */
const RARITY_CALENDAR: readonly HeroRarity[] = [..."CRCCRCECRC" + "CRCCRCECRC" + "CRCCLCECRC" + "CRCCRCECRC" + "CRCCRCECRC"].map(
  (code) => RARITY_BY_CODE[code as keyof typeof RARITY_BY_CODE]
);

export const OFFER_CYCLE_DAYS = RARITY_CALENDAR.length;

const daysOf = (rarity: HeroRarity, days: readonly HeroRarity[] = RARITY_CALENDAR) => days.filter((day) => day === rarity).length;

/** Days of each rarity in one cycle. */
export const OFFER_RARITY_DAYS: Record<HeroRarity, number> = {
  common: daysOf("common"),
  rare: daysOf("rare"),
  epic: daysOf("epic"),
  legendary: daysOf("legendary"),
};

export interface MechaOffer {
  /** HKT calendar day, "YYYY-MM-DD". */
  day: string;
  rarity: HeroRarity;
  mechas: HeroTemplate[];
}

export function mechaOffer(now: Date): MechaOffer {
  const dayNumber = hktDayNumber(now);
  const dayOfCycle = dayNumber % OFFER_CYCLE_DAYS;
  const rarity = RARITY_CALENDAR[dayOfCycle];
  const pool = HERO_TEMPLATES.filter((template) => template.rarity === rarity);

  // Sets of this rarity offered before today: walk the pool three at a time.
  const cycle = Math.floor(dayNumber / OFFER_CYCLE_DAYS);
  const setsBefore = cycle * OFFER_RARITY_DAYS[rarity] + daysOf(rarity, RARITY_CALENDAR.slice(0, dayOfCycle));
  const mechas = Array.from({ length: SET_SIZE }, (_, i) => pool[(setsBefore * SET_SIZE + i) % pool.length]);

  return { day: hktDateKey(now), rarity, mechas };
}
