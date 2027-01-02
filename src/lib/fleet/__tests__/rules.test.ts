import { describe, expect, it } from "vitest";
import { DOCK_UPGRADES, LAND, NO_SHIPS, YARD } from "@/lib/fleet/config";
import {
  accrueCapacity, capacityPerDay, dockTonsAt, dockUpgradeFrom, piratesGoFirst, activeDefenceHour, addShips, battleTimeFor, isEmpty, landConditions, launchBlock, mineOreReady, nextDefenceSlot,
  arePiratesCarried, carriedPirateAttack, keepPirateDay, nextPirateAttack, orderCost, pickBesieger, pirateAttackTons, pirateFleet, sizeBand, subtractShips, tonsOf,
  type LandTenure, type YardClock,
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
  const yard = (over: Partial<YardClock> = {}): YardClock => ({ capacity: 0, capacityPart: 0, capacityAt: start, ...over });
  const held = (from: number, to: number | null): LandTenure => ({
    startsAt: later(start, from), endsAt: to === null ? null : later(start, to),
  });
  /** Units earned, fractions included. */
  const earned = ({ capacity, capacityPart }: YardClock) => capacity + capacityPart / (24 * HOUR);

  it("grants one unit per 24 minutes and keeps the fraction", () => {
    expect(accrueCapacity(yard({ capacity: 10 }), [], later(start, 24 * MINUTE - 1)).capacity).toBe(10);
    const after = accrueCapacity(yard({ capacity: 10 }), [], later(start, 50 * MINUTE));
    expect(after).toEqual({ capacity: 12, capacityPart: 2 * MINUTE * YARD.CAPACITY_PER_DAY, capacityAt: later(start, 50 * MINUTE) });
    expect(accrueCapacity(after, [], later(start, 72 * MINUTE)).capacity).toBe(13);
  });

  it("adds ten a day for each holding, only while it is held", () => {
    const day = 24 * HOUR;
    const total = (...land: LandTenure[]) => accrueCapacity(yard(), land, later(start, 2 * day)).capacity;
    expect(total()).toBe(120);
    expect(total(held(-day, null))).toBe(140);
    expect(total(held(-day, null), held(0, null))).toBe(160);
    expect(total(held(-day, day))).toBe(130);
    expect(total(held(day, null), held(-day, day / 2))).toBe(135);
    expect(total(held(-2 * day, 0), held(2 * day, null), held(3 * day, null))).toBe(120);
  });

  it("gives the same total however often it is read, across every change of land", () => {
    const land = [held(-HOUR, 311 * MINUTE + 17), held(200 * MINUTE + 1, 900 * MINUTE + 333), held(901 * MINUTE, null)];
    const end = 30 * HOUR + 1;
    let often = yard();
    for (let ms = 0; ms < end; ms += 7 * MINUTE + 13) often = accrueCapacity(often, land, later(start, ms));
    often = accrueCapacity(often, land, later(start, end));
    expect(often).toEqual(accrueCapacity(yard(), land, later(start, end)));
    const landMs = 311 * MINUTE + 17 + (700 * MINUTE + 332) + (end - 901 * MINUTE);
    expect(earned(often)).toBeCloseTo((end * 60 + landMs * 10) / (24 * HOUR), 9);
  });

  it("saves a week and does not bank time while full", () => {
    expect(YARD.CAPACITY_MAX).toBe(7 * capacityPerDay(LAND.MAX_HOLDINGS));
    const now = later(start, 30 * 24 * HOUR);
    const full = accrueCapacity(yard({ capacity: 100 }), [held(0, 29 * 24 * HOUR)], now);
    expect(full).toEqual({ capacity: YARD.CAPACITY_MAX, capacityPart: 0, capacityAt: now });
    expect(accrueCapacity({ ...full, capacity: full.capacity - 60 }, [], now).capacity).toBe(YARD.CAPACITY_MAX - 60);
  });

  it("ignores a clock that runs backwards", () => {
    const before = yard({ capacity: 5, capacityPart: 9 });
    expect(accrueCapacity(before, [held(-HOUR, null)], later(start, -HOUR))).toEqual(before);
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

  it("finishes a first order within 3 minutes at the same price, and never slower than usual", () => {
    for (const batches of [1, 2, 20, 60]) {
      const normal = orderCost("clerk", batches, 20);
      expect(orderCost("clerk", batches, 20, true)).toEqual({ ...normal, buildMs: Math.min(normal.buildMs, 3 * MINUTE) });
    }
  });

  it("gives a first order over 60 alloy its normal time", () => {
    expect(orderCost("clerk", 61, 20, true)).toEqual(orderCost("clerk", 61, 20));
    expect(orderCost("inspector", 30, 20, true).buildMs).toBe(3 * MINUTE);
    expect(orderCost("inspector", 31, 20, true).buildMs).toBe(124 * MINUTE);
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

describe("pirate attacks", () => {
  const at20 = { defenceHour: 20, pendingDefenceHour: null, pendingDefenceHourAt: null, protectedUntil: null };
  const day = 24 * HOUR;

  it("come at the first defence hour a week on", () => {
    expect(nextPirateAttack(at20, hkt(1, "20:00"), hkt(1, "20:05"))).toEqual(hkt(8, "20:00"));
    expect(nextPirateAttack(at20, hkt(1, "20:01"), hkt(1, "20:05"))).toEqual(hkt(9, "20:00"));
  });

  it("keep their clock when a player takes the land, but wait for protection", () => {
    const from = (protectedUntil: Date, due: Date, now: Date) => carriedPirateAttack({ ...at20, protectedUntil }, due, now);
    expect(from(hkt(4, "20:00"), hkt(7, "20:00"), hkt(1, "20:00"))).toEqual(hkt(7, "20:00"));
    expect(from(hkt(4, "20:00"), hkt(2, "20:00"), hkt(3, "20:05"))).toEqual(hkt(4, "20:00"));
    expect(from(hkt(4, "20:00"), hkt(5, "21:00"), hkt(1, "20:00"))).toEqual(hkt(6, "20:00"));
    // Settling late must not add a day, unless their time has gone by.
    expect(from(hkt(2, "20:00"), hkt(1, "20:00"), hkt(2, "19:59"))).toEqual(hkt(2, "20:00"));
    expect(from(hkt(2, "20:00"), hkt(1, "20:00"), hkt(2, "20:00"))).toEqual(hkt(3, "20:00"));
    expect(from(hkt(2, "20:00"), hkt(1, "20:00"), hkt(9, "20:01"))).toEqual(hkt(11, "20:00"));
  });

  it("never come under protection, or with less than a day of notice", () => {
    expect(nextPirateAttack({ ...at20, protectedUntil: hkt(12, "21:00") }, hkt(1, "20:00"), hkt(1, "20:00"))).toEqual(hkt(13, "20:00"));
    for (const now of [hkt(8, "19:00"), hkt(8, "20:01"), hkt(25, "20:00"), hkt(25, "20:01")]) {
      const next = nextPirateAttack(at20, hkt(1, "20:00"), now);
      expect(next.getTime() - now.getTime()).toBeGreaterThanOrEqual(day);
      expect(hktHour(next)).toBe(20);
    }
  });

  it("use the hour in force on the day", () => {
    const moving = { ...at20, pendingDefenceHour: 6, pendingDefenceHourAt: hkt(4, "20:00") };
    expect(nextPirateAttack(moving, hkt(1, "20:00"), hkt(1, "20:00"))).toEqual(hkt(9, "06:00"));
  });

  it("follow a new defence hour on the same day, unless they are already announced", () => {
    const due = hkt(8, "20:00");
    const change = (hour: number, from: Date) => ({ ...at20, pendingDefenceHour: hour, pendingDefenceHourAt: from });
    expect(keepPirateDay(change(6, hkt(5, "00:00")), due, hkt(2, "00:00"))).toEqual(hkt(8, "06:00"));
    expect(keepPirateDay(change(6, hkt(9, "00:00")), due, hkt(6, "00:00"))).toEqual(due);
    expect(keepPirateDay(at20, hkt(8, "06:00"), hkt(6, "05:00"))).toEqual(hkt(8, "20:00"));
    expect(keepPirateDay(at20, hkt(8, "06:00"), hkt(6, "06:00"))).toEqual(hkt(8, "06:00"));
  });

  it("cannot be put off by changing the hour again and again", () => {
    let due = hkt(8, "20:00");
    for (let hour = 0; hour < 60; hour += 1) {
      const now = later(hkt(3, "00:00"), hour * HOUR);
      const hours = { ...at20, pendingDefenceHour: (hour * 7) % 24, pendingDefenceHourAt: later(now, LAND.DEFENCE_HOUR_CHANGE_MS) };
      due = keepPirateDay(hours, due, now);
      expect(due.getTime()).toBeGreaterThanOrEqual(hkt(8, "00:00").getTime());
      expect(due.getTime()).toBeLessThan(hkt(9, "00:00").getTime());
    }
  });

  it("bring 80% of the garrison or half the land's own strength, whichever is more, within the battle limit", () => {
    expect(pirateAttackTons(3_000, 300)).toBe(2_400);
    expect(pirateAttackTons(1_001, 1_600)).toBe(800);
    expect(pirateAttackTons(1_001, 1_800)).toBe(900);
    expect(pirateAttackTons(1, 300)).toBe(150);
    expect(pirateAttackTons(3_000, 9_000)).toBe(LAND.BATTLE_LIMIT_TONS);
  });

  it("come at the land's usual strength when nobody is there", () => {
    expect(pirateAttackTons(0, 300)).toBe(300);
  });

  it("count as carried over only when they come sooner than a week after the capture", () => {
    const taken = hkt(1, "20:00");
    expect(arePiratesCarried(taken, hkt(2, "20:00"))).toBe(true);
    expect(arePiratesCarried(taken, hkt(7, "20:00"))).toBe(true);
    expect(arePiratesCarried(taken, hkt(8, "20:00"))).toBe(false);
    // A new defence hour moves them within their day. They are still not carried over.
    const moved = keepPirateDay(hours(20, 3, hkt(5, "00:00")), nextPirateAttack({ ...hours(20), protectedUntil: null }, taken, taken), hkt(2, "00:00"));
    expect(moved).toEqual(hkt(8, "03:00"));
    expect(arePiratesCarried(taken, moved)).toBe(false);
  });

  it("fight before a smaller siege, and after an equal or bigger one", () => {
    expect(piratesGoFirst(801, 800)).toBe(true);
    expect(piratesGoFirst(800, 800)).toBe(false);
    expect(piratesGoFirst(800, 3_000)).toBe(false);
  });
});

describe("dock upgrades", () => {
  it("grow the dock by even steps to the top, each costing more than the last", () => {
    expect(dockTonsAt(0)).toBe(10_000);
    const steps = DOCK_UPGRADES.map((_, level) => dockUpgradeFrom(level)!);
    expect(steps.map((step) => step.dockTons)).toEqual([12_500, 15_000, 17_500, 20_000, 22_500, 25_000, 27_500, 30_000]);
    for (const [i, step] of steps.slice(1).entries()) {
      expect(step.alloy).toBeGreaterThan(steps[i].alloy);
      expect(step.credits).toBeGreaterThan(steps[i].credits);
    }
    expect(dockUpgradeFrom(DOCK_UPGRADES.length)).toBeNull();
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
      { key: "age", met: false, label: "Account at least 3 days old. About 72 hours to go." },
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
