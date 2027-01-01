import { describe, expect, it } from "vitest";
import { LAND, NO_SHIPS, YARD } from "@/lib/fleet/config";
import {
  accrueCapacity, activeDefenceHour, addShips, battleTimeFor, isEmpty, landConditions, launchBlock, mineOreReady, nextDefenceSlot,
  orderCost, pickBesieger, pirateFleet, sizeBand, subtractShips, tonsOf,
} from "@/lib/fleet/rules";
import { hktHour } from "@/lib/hkt";

const HOUR = 3_600_000;
const MINUTE = 60_000;
const hkt = (day: number, time: string) => new Date(`2027-01-${String(day).padStart(2, "0")}T${time}:00+08:00`);
const later = (date: Date, ms: number) => new Date(date.getTime() + ms);
const hours = (defenceHour: number, pending: number | null = null, at: Date | null = null) =>
  ({ defenceHour, pendingDefenceHour: pending, pendingDefenceHourAt: at });
const holding = (protectedUntil: Date | null, ...args: Parameters<typeof hours>) => ({ ...hours(...args), protectedUntil });

describe("ship sums", () => {
  const a = { clerk: 10, bailiff: 2, inspector: 1 };

  it("weighs, adds and subtracts", () => {
    expect(tonsOf(a)).toBe(40);
    expect(addShips(a, a)).toEqual({ clerk: 20, bailiff: 4, inspector: 2 });
    expect(subtractShips(a, { clerk: 10, bailiff: 1, inspector: 0 })).toEqual({ clerk: 0, bailiff: 1, inspector: 1 });
    expect(subtractShips(a, { clerk: 0, bailiff: 3, inspector: 0 })).toBeNull();
    expect(a).toEqual({ clerk: 10, bailiff: 2, inspector: 1 });
  });

  it("spots an empty fleet", () => {
    expect(isEmpty(NO_SHIPS)).toBe(true);
    expect(isEmpty({ ...NO_SHIPS, clerk: 1 })).toBe(false);
  });
});

describe("accrueCapacity", () => {
  const start = hkt(1, "00:00");

  it("grants one unit per 24 minutes and keeps the fraction", () => {
    expect(accrueCapacity(10, start, later(start, 24 * MINUTE - 1))).toEqual({ capacity: 10, capacityAt: start });
    expect(accrueCapacity(10, start, later(start, 50 * MINUTE))).toEqual({ capacity: 12, capacityAt: later(start, 48 * MINUTE) });
    expect(accrueCapacity(0, start, later(start, 24 * HOUR)).capacity).toBe(YARD.CAPACITY_PER_DAY);
  });

  it("gives the same total however often it is read", () => {
    let yard = { capacity: 0, capacityAt: start };
    for (let m = 7; m <= 24 * 60; m += 7) yard = accrueCapacity(yard.capacity, yard.capacityAt, later(start, m * MINUTE));
    expect(yard).toEqual(accrueCapacity(0, start, later(start, 1435 * MINUTE)));
  });

  it("does not bank time while full", () => {
    const now = later(start, 30 * 24 * HOUR);
    const full = accrueCapacity(100, start, now);
    expect(full).toEqual({ capacity: YARD.CAPACITY_MAX, capacityAt: now });
    expect(accrueCapacity(full.capacity - 60, full.capacityAt, now).capacity).toBe(120);
    expect(accrueCapacity(YARD.CAPACITY_MAX, start, later(start, MINUTE)).capacityAt).toEqual(later(start, MINUTE));
  });

  it("ignores a clock that runs backwards", () => {
    expect(accrueCapacity(5, start, later(start, -HOUR))).toEqual({ capacity: 5, capacityAt: start });
    expect(accrueCapacity(YARD.CAPACITY_MAX, start, later(start, -HOUR)).capacityAt).toEqual(start);
  });
});

describe("mineOreReady", () => {
  const start = hkt(1, "00:00");

  it("grants whole ore, keeps the fraction and caps", () => {
    expect(mineOreReady(start, later(start, 2 * HOUR))).toEqual({ ore: 0, claimedAt: start });
    expect(mineOreReady(start, later(start, 5 * HOUR))).toEqual({ ore: 2, claimedAt: later(start, 4.8 * HOUR) });
    const late = later(start, 90 * 24 * HOUR);
    expect(mineOreReady(start, late)).toEqual({ ore: LAND.MINE_ORE_MAX, claimedAt: late });
    expect(mineOreReady(start, later(start, -1))).toEqual({ ore: 0, claimedAt: start });
  });
});

describe("orderCost", () => {
  it("prices whole batches", () => {
    expect(orderCost("clerk", 3, 20)).toEqual({ quantity: 30, alloy: 3, credits: 60, buildMs: 6 * MINUTE });
    expect(orderCost("bailiff", 3, 20)).toEqual({ quantity: 6, alloy: 3, credits: 60, buildMs: 6 * MINUTE });
    expect(orderCost("inspector", 3, 15)).toEqual({ quantity: 3, alloy: 6, credits: 90, buildMs: 12 * MINUTE });
  });
});

describe("defence hours", () => {
  it("reads the Hong Kong hour, not the UTC one", () => {
    expect([hkt(1, "00:00"), hkt(1, "07:59"), hkt(1, "23:30")].map(hktHour)).toEqual([0, 7, 23]);
  });

  it("switches to a pending hour exactly when it takes effect", () => {
    const change = hkt(5, "15:00");
    expect(activeDefenceHour(hours(20, 9, change), later(change, -1))).toBe(20);
    expect(activeDefenceHour(hours(20, 9, change), change)).toBe(9);
    expect(activeDefenceHour(hours(20), change)).toBe(20);
    expect(activeDefenceHour(hours(20, 0, change), change)).toBe(0);
  });

  it("waits at least eight hours after arrival", () => {
    expect(battleTimeFor(holding(null, 20), hkt(1, "12:00"))).toEqual(hkt(1, "20:00"));
    expect(battleTimeFor(holding(null, 20), later(hkt(1, "12:00"), 1))).toEqual(hkt(2, "20:00"));
    expect(battleTimeFor(holding(null, 0), hkt(1, "15:30"))).toEqual(hkt(2, "00:00"));
  });

  it("waits for protection to end, even partway through an hour", () => {
    const arrived = hkt(1, "10:00");
    expect(battleTimeFor(holding(hkt(4, "20:00"), 20), arrived)).toEqual(hkt(4, "20:00"));
    expect(battleTimeFor(holding(hkt(4, "20:01"), 20), arrived)).toEqual(hkt(5, "20:00"));
    expect(battleTimeFor(holding(hkt(1, "11:00"), 20), arrived)).toEqual(hkt(1, "20:00"));
  });

  it("follows an hour change that lands between arrival and battle", () => {
    const arrived = hkt(1, "13:00");
    expect(battleTimeFor(holding(null, 20, 23, hkt(2, "10:00")), arrived)).toEqual(hkt(2, "23:00"));
    expect(battleTimeFor(holding(null, 20, 9, hkt(2, "10:00")), arrived)).toEqual(hkt(3, "09:00"));
    expect(battleTimeFor(holding(null, 20, 9, hkt(2, "20:00")), arrived)).toEqual(hkt(3, "09:00"));
    expect(battleTimeFor(holding(null, 20, 9, hkt(2, "20:01")), arrived)).toEqual(hkt(2, "20:00"));
  });

  it("always finds a slot within 48 hours of the earliest allowed moment", () => {
    for (let from = 0; from < 24; from += 1) {
      for (let to = 0; to < 24; to += 1) {
        for (let change = 0; change < 60; change += 5) {
          const arrived = hkt(1, "00:30");
          const land = holding(null, from, to, later(arrived, change * HOUR));
          const battle = battleTimeFor(land, arrived);
          const wait = battle.getTime() - arrived.getTime();
          expect(wait).toBeGreaterThanOrEqual(8 * HOUR);
          expect(wait).toBeLessThan(56 * HOUR);
          expect((battle.getUTCHours() + 8) % 24).toBe(activeDefenceHour(land, battle));
        }
      }
    }
  });

  it("gives waiting besiegers the following slot, never the same one", () => {
    expect(nextDefenceSlot(hours(20), hkt(1, "20:00"))).toEqual(hkt(2, "20:00"));
    expect(nextDefenceSlot(hours(20), later(hkt(1, "20:00"), -1))).toEqual(hkt(1, "20:00"));
    expect(nextDefenceSlot(hours(20, 6, hkt(1, "22:00")), hkt(1, "20:00"))).toEqual(hkt(2, "06:00"));
  });

  it("rejects an impossible hour instead of looping", () => {
    expect(() => nextDefenceSlot(hours(24), hkt(1, "20:00"))).toThrow();
  });
});

describe("pickBesieger", () => {
  const fleet = (id: string, tons: number, hour: string) => ({ id, tons, arrivesAt: hkt(1, hour) });

  it("takes the largest, then the earliest, then the lowest id", () => {
    expect(pickBesieger([fleet("a", 100, "01:00"), fleet("b", 200, "02:00")]).id).toBe("b");
    expect(pickBesieger([fleet("a", 200, "02:00"), fleet("b", 200, "01:00")]).id).toBe("b");
    expect(pickBesieger([fleet("b", 200, "01:00"), fleet("a", 200, "01:00")]).id).toBe("a");
  });

  it("needs at least one fleet", () => {
    expect(() => pickBesieger([])).toThrow();
  });
});

describe("pirateFleet", () => {
  it("stays within 5% below the asked tonnage and repeats for a seed", () => {
    for (const tons of [1, 7, 19, 60, 300, 500, 1000, 1800, 3000]) {
      for (let n = 0; n < 200; n += 1) {
        const fleet = pirateFleet(tons, `p${n}`);
        expect(Object.values(fleet).every((count) => Number.isInteger(count) && count >= 0)).toBe(true);
        expect(tonsOf(fleet)).toBeLessThanOrEqual(tons);
        expect(tonsOf(fleet)).toBeGreaterThanOrEqual(tons * 0.95);
        expect(pirateFleet(tons, `p${n}`)).toEqual(fleet);
      }
    }
  });

  it("leads with each ship about a third of the time", () => {
    const leads = { clerk: 0, bailiff: 0, inspector: 0 };
    for (let n = 0; n < 3000; n += 1) {
      const fleet = pirateFleet(300, `lead${n}`);
      if (fleet.clerk > 150 - 20) leads.clerk += 1;
      else if (fleet.bailiff * 5 > 150 - 20) leads.bailiff += 1;
      else if (fleet.inspector * 20 > 150 - 20) leads.inspector += 1;
    }
    for (const count of Object.values(leads)) expect(count / 3000).toBeCloseTo(1 / 3, 1);
  });
});

describe("sizeBand", () => {
  it("splits the battle limit into thirds", () => {
    expect([100, 1000, 1001, 2000, 2001, 3000].map(sizeBand)).toEqual(["small", "small", "medium", "medium", "large", "large"]);
  });
});

describe("launchBlock", () => {
  const now = hkt(10, "12:00");
  const ready = { accountCreatedAt: hkt(7, "12:00"), raidsFinished: 1, emailOk: true };

  it("lets a ready pilot launch, at exactly three days", () => {
    expect(launchBlock(ready, now)).toBeNull();
  });

  it("names the first thing to do", () => {
    expect(launchBlock({ ...ready, raidsFinished: 0, emailOk: false }, now)).toBe("Win one pirate raid before you take land.");
    expect(launchBlock({ ...ready, emailOk: false }, now)).toBe("Verify your email address before you take land.");
  });

  it("lists every condition at once, in step with the refusal", () => {
    const nothing = { accountCreatedAt: now, raidsFinished: 0, emailOk: false };
    expect(landConditions(nothing, now)).toEqual([
      { key: "raid", met: false, label: "Win one pirate raid" },
      { key: "email", met: false, label: "Verify your email address" },
      { key: "age", met: false, label: "Account 3 days old. About 72 hours to go." },
    ]);
    for (const raidsFinished of [0, 1]) {
      for (const emailOk of [false, true]) {
        for (const accountCreatedAt of [now, ready.accountCreatedAt]) {
          const pilot = { raidsFinished, emailOk, accountCreatedAt };
          expect(launchBlock(pilot, now) === null).toBe(landConditions(pilot, now).every((condition) => condition.met));
        }
      }
    }
  });

  it("says how long a new account has to wait", () => {
    const wait = (ms: number) => launchBlock({ ...ready, accountCreatedAt: later(ready.accountCreatedAt, ms) }, now);
    expect(wait(1)).toBe("Your account must be 3 days old before you take land. About 1 hour to go.");
    expect(wait(47.5 * HOUR)).toBe("Your account must be 3 days old before you take land. About 48 hours to go.");
  });
});
