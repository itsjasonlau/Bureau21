import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { orderCost } from "@/lib/fleet/rules";
import { openFleetState } from "@/lib/fleet/server/state";
import { build, smelt } from "@/lib/fleet/server/yard";
import { prisma } from "@/lib/prisma";
import { NOON, expectLedgerBalances, key, makePilot, outcomes, resetDb, setNow, ships, times } from "./db-kit";

const MINUTE = 60_000;
const after = (minutes: number) => new Date(NOON.getTime() + minutes * MINUTE);
const orders = () => prisma.shipOrder.findMany({ orderBy: { completesAt: "asc" } });

describe.skipIf(!hasTestDb)("a pilot's first ship order (real Postgres)", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(expectLedgerBalances);
  afterAll(() => prisma.$disconnect());

  it("takes 3 minutes at the normal price, as the state said it would, and the next takes its normal time", async () => {
    const pilot = await makePilot({ alloy: 160, credits: 10_000 });
    const before = await openFleetState(pilot);
    expect(before.isFirstOrder).toBe(true);
    const promised = orderCost("inspector", 30, before.buildCreditsPerAlloy, before.isFirstOrder);
    await build(pilot, { ship: "inspector", batches: 30, requestKey: key() });
    await build(pilot, { ship: "inspector", batches: 50, requestKey: key() });
    expect(await orders()).toMatchObject([
      { startsAt: NOON, completesAt: new Date(NOON.getTime() + promised.buildMs), alloySpent: 60, creditSpent: 1_200 },
      { startsAt: after(3), completesAt: after(203), alloySpent: 100, creditSpent: 2_000 },
    ]);
    setNow(after(3));
    expect(await openFleetState(pilot)).toMatchObject({
      isFirstOrder: false, hangar: ships({ inspector: 30 }), alloy: 0, capacity: before.capacity, credits: 6_800,
    });
  });

  it("takes its normal time over 60 alloy, and still was the first", async () => {
    const pilot = await makePilot({ alloy: 122 });
    await build(pilot, { ship: "clerk", batches: 61, requestKey: key() });
    await build(pilot, { ship: "clerk", batches: 61, requestKey: key() });
    expect((await orders()).map((order) => order.completesAt)).toEqual([after(122), after(244)]);
  });

  it("does not come back once every order is delivered", async () => {
    const pilot = await makePilot({ alloy: 100 });
    await build(pilot, { ship: "clerk", batches: 40, requestKey: key() });
    setNow(after(60));
    expect((await openFleetState(pilot)).orders).toEqual([]);
    await build(pilot, { ship: "clerk", batches: 40, requestKey: key() });
    expect((await orders())[1]).toMatchObject({ startsAt: after(60), completesAt: after(140) });
  });

  it("is not used up by a refused order, and keeps the normal limits", async () => {
    const pilot = await makePilot({ alloy: 10, credits: 100 });
    await expect(build(pilot, { ship: "clerk", batches: 11, requestKey: key() })).rejects.toThrow("alloy");
    await expect(build(pilot, { ship: "clerk", batches: 10, requestKey: key() })).rejects.toThrow("credits");
    await expect(build(pilot, { ship: "clerk", batches: 1_001, requestKey: key() })).rejects.toThrow("room");
    await expect(smelt(pilot, { ore: 61, requestKey: key() })).rejects.toThrow("60 ore");
    expect(await openFleetState(pilot)).toMatchObject({ isFirstOrder: true, alloy: 10, credits: 100 });
    await build(pilot, { ship: "clerk", batches: 5, requestKey: key() });
    expect(await orders()).toMatchObject([{ completesAt: after(3) }]);
  });

  it("goes to one order when several race, or one is sent again", async () => {
    for (let round = 0; round < 5; round += 1) {
      await resetDb();
      const pilot = await makePilot({ alloy: 100 });
      const same = key();
      await outcomes([
        ...times(6, () => build(pilot, { ship: "clerk", batches: 20, requestKey: same })),
        ...times(6, () => build(pilot, { ship: "bailiff", batches: 20, requestKey: key() })),
      ]);
      const built = await orders();
      expect(built.map((order) => order.completesAt)).toEqual([after(3), after(43), after(83)]);
      expect(built.map((order) => order.startsAt)).toEqual([NOON, after(3), after(43)]);
    }
  });

  it("is each pilot's own", async () => {
    const [one, two] = [await makePilot({ alloy: 50 }), await makePilot({ alloy: 50 })];
    await build(one, { ship: "clerk", batches: 50, requestKey: key() });
    expect((await openFleetState(two)).isFirstOrder).toBe(true);
  });
});
