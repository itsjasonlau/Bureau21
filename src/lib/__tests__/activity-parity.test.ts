import { describe, expect, it } from "vitest";
import {
  CREDITS_PER_ORE,
  EXPLORATION_BALANCE,
  FISHING_BALANCE,
  MINING_BALANCE,
  pickWeighted,
  SMUGGLER_RUNS,
  smugglerAverage,
  smugglerFine,
} from "@/lib/balance";

/**
 * Expected credits per point of motivation for each motivation activity,
 * computed exactly from the tables in balance.ts. Ore is valued at the
 * refinery price; herbs and XP are not counted.
 */
const sumChance = (table: readonly { chance: number }[]) => table.reduce((sum, e) => sum + e.chance, 0);
const mean = (min: number, max: number) => (min + max) / 2;

/** What each run pays on average to a pilot holding `credits` (the fine is a share of the balance). */
const smugglerRates = (credits: number) => SMUGGLER_RUNS.map((run) => smugglerAverage(run, smugglerFine(run, credits)) / run.motivation);

const fishingPerMotivation =
  FISHING_BALANCE.CATCHES.reduce((sum, c) => sum + c.chance * c.credits, 0) / FISHING_BALANCE.MOTIVATION_COST;

const miningPerMotivation =
  (mean(MINING_BALANCE.CONTRACT_CREDITS_MIN, MINING_BALANCE.CONTRACT_CREDITS_MAX) +
    CREDITS_PER_ORE * mean(MINING_BALANCE.ORE_MIN, MINING_BALANCE.ORE_MAX) +
    MINING_BALANCE.FINDS.reduce((sum, f) => sum + f.chance * (f.credits + CREDITS_PER_ORE * f.ore), 0)) /
  MINING_BALANCE.MOTIVATION_COST;

const explorationPerMotivation =
  EXPLORATION_BALANCE.EVENTS.reduce((sum, e) => sum + e.chance * (e.credits + CREDITS_PER_ORE * e.ore), 0) /
  EXPLORATION_BALANCE.MOTIVATION_COST;

describe("motivation activity parity", () => {
  it("every outcome table's chances sum to 1", () => {
    for (const table of [FISHING_BALANCE.CATCHES, MINING_BALANCE.FINDS, EXPLORATION_BALANCE.EVENTS]) {
      expect(sumChance(table)).toBeCloseTo(1, 12);
    }
  });

  it("pays the expected credits per motivation", () => {
    expect(fishingPerMotivation).toBeCloseTo(6.675, 10);
    expect(miningPerMotivation).toBeCloseTo(6.6133, 4);
    expect(explorationPerMotivation).toBeCloseTo(6.3525, 10);
  });

  it("keeps smuggling income within 3 percent of the old random run", () => {
    const average = (rates: number[]) => rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
    expect(Math.abs(average(smugglerRates(10_000)) / 6.2 - 1)).toBeLessThan(0.03);
    expect(Math.abs(average(smugglerRates(0)) / 6.8 - 1)).toBeLessThan(0.03);
  });

  it("pays more on average for a riskier smuggling run", () => {
    for (const credits of [0, 1_000, 10_000]) {
      const rates = smugglerRates(credits);
      expect(rates).toEqual([...rates].sort((a, b) => a - b));
    }
  });

  it("keeps every activity within 1.5x of every other", () => {
    const rates = [
      ...smugglerRates(0),
      ...smugglerRates(10_000),
      fishingPerMotivation,
      miningPerMotivation,
      explorationPerMotivation,
    ];
    expect(Math.max(...rates) / Math.min(...rates)).toBeLessThanOrEqual(1.5);
    for (const rate of rates) {
      expect(rate).toBeGreaterThanOrEqual(5);
      expect(rate).toBeLessThanOrEqual(8);
    }
  });
});

describe("pickWeighted", () => {
  const table = [
    { key: "a", chance: 0.1 },
    { key: "b", chance: 0.6 },
    { key: "c", chance: 0.3 },
  ];

  it("maps a roll to the band it falls in", () => {
    expect(pickWeighted(table, 0).key).toBe("a");
    expect(pickWeighted(table, 0.099).key).toBe("a");
    expect(pickWeighted(table, 0.1).key).toBe("b");
    expect(pickWeighted(table, 0.69).key).toBe("b");
    expect(pickWeighted(table, 0.7).key).toBe("c");
  });

  it("falls back to the last entry for rounding slack", () => {
    expect(pickWeighted(table, 0.9999999999).key).toBe("c");
  });
});
