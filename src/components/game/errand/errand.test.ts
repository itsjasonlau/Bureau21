import { describe, expect, it } from "vitest";
import { FISHING_BALANCE, pickWeighted } from "@/lib/balance";
import { adjustCatchRoll } from "@/lib/course-effects";
import { applyPassiveRegeneration, planMotivationSpend } from "@/lib/vitals";
import { catchOdds } from "./odds";
import { afterSpend, fuelAt, motivationAt, msUntilFuel, msUntilMotivation, waitText } from "./regen";

const MIN = 60_000;
const START = Date.UTC(2027, 0, 1, 0, 0, 7);

describe("motivation on the page", () => {
  it("matches the server after a spend and keeps the minutes already waited", () => {
    const seed = { value: 30, at: START };
    const now = START + 40 * MIN;
    const server = planMotivationSpend({ motivation: 30, lastMotivationAt: new Date(START) }, 20, new Date(now));

    expect(motivationAt(seed, now)).toBe(server.available);
    expect(afterSpend(seed, server.remaining, now)).toEqual({ value: 12, at: server.data.lastMotivationAt.getTime() });
  });

  it("says exactly when the next errand can be paid for", () => {
    const seed = { value: 8, at: START };
    const wait = msUntilMotivation(seed, 10, START + 10 * MIN);

    expect(wait).toBe(20 * MIN);
    expect(motivationAt(seed, START + 30 * MIN - 1)).toBe(9);
    expect(motivationAt(seed, START + 30 * MIN)).toBe(10);
  });

  it("needs no wait when there is enough, and never promises more than the cap", () => {
    expect(msUntilMotivation({ value: 50, at: START }, 50, START)).toBe(0);
    expect(msUntilMotivation({ value: 50, at: START }, 501, START)).toBeNull();
  });
});

describe("fuel on the page", () => {
  it("matches the server's regeneration at every second", () => {
    for (let s = 0; s <= 400; s += 1) {
      const now = START + s * 1000;
      const server = applyPassiveRegeneration(
        { fuel: 2, hull: 100, lifeForce: 15, level: 1, lastFuelRegen: new Date(START) },
        new Date(now)
      );
      expect(fuelAt({ value: 2, at: START }, now)).toBe(server.fuel);
    }
  });

  it("counts down to the mark where there is enough", () => {
    const seed = { value: 2, at: START };
    const wait = msUntilFuel(seed, 5, START);

    expect(fuelAt(seed, START + wait - 1)).toBe(4);
    expect(fuelAt(seed, START + wait)).toBe(5);
  });
});

describe("waitText", () => {
  it.each([[1, "1 min"], [59 * MIN, "59 min"], [60 * MIN, "1 h"], [200 * MIN + 1, "3 h 21 min"]])("%i ms is %s", (ms, text) => {
    expect(waitText(ms)).toBe(text);
  });
});

describe("catchOdds", () => {
  it.each([0, 400, 1000])("matches what the fishing route rolls at %i points", (points) => {
    const rolls = 100_000;
    const counts = new Map<string, number>();
    for (let i = 0; i < rolls; i += 1) {
      const { name } = pickWeighted(FISHING_BALANCE.CATCHES, adjustCatchRoll((i + 0.5) / rolls, points));
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const odds = catchOdds(points);

    expect(odds.reduce((sum, row) => sum + row.chance, 0)).toBeCloseTo(1, 10);
    for (const row of odds) expect(row.chance).toBeCloseTo((counts.get(row.name) ?? 0) / rolls, 3);
  });
});
