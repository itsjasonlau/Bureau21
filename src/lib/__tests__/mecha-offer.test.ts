import { describe, expect, it } from "vitest";
import { HERO_TEMPLATES, type HeroRarity } from "@/lib/hero-data";
import { OFFER_CYCLE_DAYS, OFFER_RARITY_DAYS, mechaOffer } from "@/lib/mecha-offer";

const START = new Date("2026-12-31T16:00:00Z"); // midnight HKT, 2027-01-01
const day = (offset: number, ms = 0) => new Date(START.getTime() + offset * 86_400_000 + ms);
const offers = (days: number) => Array.from({ length: days }, (_, i) => mechaOffer(day(i)));
const slugs = (date: Date) => mechaOffer(date).mechas.map((m) => m.slug);

describe("mechaOffer", () => {
  it("offers three different mechas of one rarity", () => {
    for (const offer of offers(200)) {
      expect(new Set(offer.mechas.map((m) => m.slug)).size).toBe(3);
      expect(offer.mechas.every((m) => m.rarity === offer.rarity)).toBe(true);
    }
  });

  it("is the same all through the HKT day and different the next day", () => {
    for (let i = 0; i < 200; i++) {
      expect(slugs(day(i, 86_399_999))).toEqual(slugs(day(i)));
      expect([...slugs(day(i + 1))].sort()).not.toEqual([...slugs(day(i))].sort());
    }
    expect(mechaOffer(START).day).toBe("2027-01-01");
  });

  it("keeps the old pack's rarity shares exactly: 60, 28, 10 and 2 percent", () => {
    for (const offset of [0, 17, 333]) {
      const counts: Record<HeroRarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
      for (let i = 0; i < OFFER_CYCLE_DAYS; i++) counts[mechaOffer(day(offset + i)).rarity] += 1;
      expect(counts).toEqual(OFFER_RARITY_DAYS);
    }
    expect(OFFER_RARITY_DAYS).toEqual({ common: 30, rare: 14, epic: 5, legendary: 1 });
  });

  it("offers every mecha of a rarity equally often", () => {
    const seen = new Map<string, number>();
    for (const offer of offers(OFFER_CYCLE_DAYS * 40)) for (const m of offer.mechas) seen.set(m.slug, (seen.get(m.slug) ?? 0) + 1);
    for (const mecha of HERO_TEMPLATES) {
      const pool = HERO_TEMPLATES.filter((t) => t.rarity === mecha.rarity).length;
      const expected = (OFFER_RARITY_DAYS[mecha.rarity] * 40 * 3) / pool;
      expect(Math.abs((seen.get(mecha.slug) ?? 0) - expected)).toBeLessThanOrEqual(1);
    }
  });
});
