import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { abandon } from "@/lib/fleet/server/land";
import { openFleetState } from "@/lib/fleet/server/state";
import { smelt } from "@/lib/fleet/server/yard";
import { prisma } from "@/lib/prisma";
import {
  HOUR, NOON, expectLandRules, expectLedgerBalances, giveHolding, key, makePilot, outcomes, placeFleet, resetDb, setNow, times,
} from "./db-kit";

const DAY = 24;
const at = (hours: number) => new Date(NOON.getTime() + hours * HOUR);
const siege = (hours: number) => ({ purpose: "attack", status: "sieging", battleAt: at(hours) });

describe.skipIf(!hasTestDb)("yard capacity from land (real Postgres)", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(async () => {
    await expectLedgerBalances();
    await expectLandRules();
  });
  afterAll(() => prisma.$disconnect());

  it("credits both sides of a capture from the hour it happened, however late it is settled", async () => {
    const [owner, rival] = [await makePilot({ capacity: 0 }), await makePilot({ capacity: 0 })];
    await giveHolding(owner, "tithe-mine", { clerk: 100 });
    await placeFleet(rival, "tithe-mine", { inspector: 140 }, siege(DAY));
    expect(await openFleetState(owner)).toMatchObject({ capacity: 0, capacityPerDay: 70 });
    setNow(at(3 * DAY));
    expect(await openFleetState(rival)).toMatchObject({ capacity: 60 + 2 * 70, capacityPerDay: 70 });
    expect(await openFleetState(owner)).toMatchObject({ capacity: 70 + 2 * 60, capacityPerDay: 60 });
  });

  it("stays exact when two places are lost and settled in the wrong order", async () => {
    const [owner, first, second] = [await makePilot({ capacity: 0 }), await makePilot(), await makePilot()];
    await giveHolding(owner, "tithe-mine");
    await giveHolding(owner, "candle-dock");
    // The later loss is found first, because its fleet arrived first.
    await placeFleet(first, "tithe-mine", { clerk: 100 }, { ...siege(DAY), arrivesAt: at(-1) });
    await placeFleet(second, "candle-dock", { clerk: 100 }, { ...siege(2 * DAY), arrivesAt: at(-20) });
    setNow(at(4 * DAY));
    expect((await openFleetState(owner)).capacity).toBe(80 + 70 + 2 * 60);
  });

  it("gives the same total to a pilot who smelts often as to one who waits", async () => {
    const [often, once] = [await makePilot({ capacity: 0 }), await makePilot({ capacity: 0 })];
    await giveHolding(often, "tithe-mine", { clerk: 50 });
    await giveHolding(once, "candle-dock", { clerk: 50 });
    let smelted = 0;
    for (let hour = 1; hour <= 60; hour += 1) {
      setNow(new Date(at(hour).getTime() + hour * 1_234));
      if (hour === 31) {
        await abandon(often, { holdingKey: "tithe-mine" });
        await abandon(once, { holdingKey: "candle-dock" });
      }
      const { capacity } = await openFleetState(often);
      if (capacity === 0) continue;
      await smelt(often, { ore: capacity, requestKey: key() });
      smelted += capacity;
    }
    await smelt(once, { ore: 1, requestKey: key() });
    const clock = (pilotId: string) => prisma.shipyard.findUniqueOrThrow({
      where: { pilotId }, select: { capacity: true, capacityPart: true, capacityAt: true },
    });
    const waited = await clock(once.pilotId);
    setNow(waited.capacityAt);
    expect((await openFleetState(often)).capacity + smelted).toBe(waited.capacity + 1);
    expect((await clock(often.pilotId)).capacityPart).toBe(waited.capacityPart);
  });

  it("cannot be overspent while the land changes hands", async () => {
    const [owner, rival] = [await makePilot({ capacity: 0 }), await makePilot({ capacity: 0 })];
    await giveHolding(owner, "tithe-mine", { clerk: 100 });
    await placeFleet(rival, "tithe-mine", { inspector: 140 }, siege(DAY));
    setNow(at(2 * DAY));
    const { ok } = await outcomes([
      ...times(20, () => smelt(owner, { ore: 10, requestKey: key() })),
      ...times(20, () => smelt(rival, { ore: 10, requestKey: key() })),
    ]);
    expect(ok).toBe(13 + 13);
    const yards = await prisma.shipyard.findMany({ select: { alloy: true, capacity: true } });
    expect(yards).toEqual([{ alloy: 130, capacity: 0 }, { alloy: 130, capacity: 0 }]);
  });
});
