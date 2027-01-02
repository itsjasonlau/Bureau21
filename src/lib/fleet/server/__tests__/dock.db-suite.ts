import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { EconomyError } from "@/lib/economy";
import { DOCK_UPGRADES } from "@/lib/fleet/config";
import { upgradeDock } from "@/lib/fleet/server/dock";
import { abandon } from "@/lib/fleet/server/land";
import { openFleetState } from "@/lib/fleet/server/state";
import { build } from "@/lib/fleet/server/yard";
import { prisma } from "@/lib/prisma";
import {
  HOUR, NOON, expectLandRules, expectLedgerBalances, giveHolding, key, later, makePilot, outcomes, resetDb, setNow, ships, times,
} from "./db-kit";

const [FIRST, SECOND] = DOCK_UPGRADES;
const creditsOf = async (pilotId: string) => (await prisma.pilotState.findUniqueOrThrow({ where: { id: pilotId } })).credits;

describe.skipIf(!hasTestDb)("dock upgrades (real Postgres)", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(async () => {
    await expectLedgerBalances();
    await expectLandRules();
  });
  afterAll(() => prisma.$disconnect());

  it("grow the dock at once and show the next step, land bonus included", async () => {
    const pilot = await makePilot({ alloy: 100, credits: 50_000 });
    await giveHolding(pilot, "candle-dock");
    expect(await openFleetState(pilot)).toMatchObject({
      dockMax: 11_000, dockLevel: 0, dockLevelMax: 8, dockUpgrade: { level: 0, ...FIRST, dockMax: 13_500 },
    });
    await upgradeDock(pilot, { level: 0, requestKey: key() });
    expect(await openFleetState(pilot)).toMatchObject({
      dockMax: 13_500, dockLevel: 1, alloy: 100 - FIRST.alloy, credits: 50_000 - FIRST.credits,
      dockUpgrade: { level: 1, ...SECOND, dockMax: 16_000 },
    });
    expect(await prisma.fleetLedger.findMany({ where: { kind: "spend" } })).toMatchObject([{ delta: -FIRST.alloy, refId: "dock:1" }]);
  });

  it("sell one step to a double click, and to the same key sent again", async () => {
    const pilot = await makePilot({ alloy: 1_000, credits: 500_000 });
    const same = key();
    const { ok, errors } = await outcomes([
      ...times(10, () => upgradeDock(pilot, { level: 0, requestKey: same })),
      ...times(10, () => upgradeDock(pilot, { level: 0, requestKey: key() })),
    ]);
    expect([1, 10]).toContain(ok);
    expect(errors.every((error) => error instanceof EconomyError && error.status === 409)).toBe(true);
    expect(await openFleetState(pilot)).toMatchObject({ dockLevel: 1, alloy: 1_000 - FIRST.alloy });
    expect(await creditsOf(pilot.pilotId)).toBe(500_000 - FIRST.credits);
  });

  it("take nothing when the pilot is short of either price, looks ahead, or is at the top", async () => {
    const poor = await makePilot({ alloy: FIRST.alloy, credits: FIRST.credits - 1 });
    await expect(upgradeDock(poor, { level: 0, requestKey: key() })).rejects.toThrow("credits");
    expect(await openFleetState(poor)).toMatchObject({ dockLevel: 0, alloy: FIRST.alloy });
    const light = await makePilot({ alloy: FIRST.alloy - 1 });
    await expect(upgradeDock(light, { level: 0, requestKey: key() })).rejects.toThrow("alloy");
    await expect(upgradeDock(light, { level: 1, requestKey: key() })).rejects.toMatchObject({ status: 409 });
    await prisma.shipyard.update({ where: { pilotId: light.pilotId }, data: { dockLevel: 8 } });
    await expect(upgradeDock(light, { level: 8, requestKey: key() })).rejects.toThrow("as large as it can be");
    expect(await openFleetState(light)).toMatchObject({ dockMax: 30_000, dockUpgrade: null });
  });

  it("never cost ships when land with dock space is lost: the yard only stops building", async () => {
    const pilot = await makePilot({ alloy: 100, ships: { inspector: 545 } });
    await giveHolding(pilot, "candle-dock");
    await build(pilot, { ship: "inspector", batches: 5, requestKey: key() });
    await abandon(pilot, { holdingKey: "candle-dock" });
    later(HOUR);
    const state = await openFleetState(pilot);
    expect(state).toMatchObject({ hangar: ships({ inspector: 550 }), dockUsed: 11_000, dockMax: 10_000 });
    const order = { ship: "inspector" as const, batches: 1 };
    await expect(build(pilot, { ...order, requestKey: key() })).rejects.toThrow("room");
    await upgradeDock(pilot, { level: 0, requestKey: key() });
    await build(pilot, { ...order, requestKey: key() });
  });

  it("cannot overspend alloy together with ship orders", async () => {
    const pilot = await makePilot({ alloy: FIRST.alloy, credits: 100_000 });
    await outcomes([
      ...times(6, () => upgradeDock(pilot, { level: 0, requestKey: key() })),
      ...times(6, () => build(pilot, { ship: "clerk", batches: 5, requestKey: key() })),
    ]);
    const { alloy, dockLevel } = await openFleetState(pilot);
    const orders = await prisma.shipOrder.findMany();
    expect(alloy).toBe(FIRST.alloy - dockLevel! * FIRST.alloy - orders.reduce((sum, order) => sum + order.alloySpent, 0));
  });
});
