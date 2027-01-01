import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { EconomyError } from "@/lib/economy";
import { HOLDINGS, LAND } from "@/lib/fleet/config";
import { isLockTimeout } from "@/lib/fleet/server/db";
import { abandon, claimOre, recall, setDefenceHour } from "@/lib/fleet/server/land";
import { launch } from "@/lib/fleet/server/launch";
import { raid } from "@/lib/fleet/server/raid";
import { openFleetState } from "@/lib/fleet/server/state";
import { build, smelt } from "@/lib/fleet/server/yard";
import type { Commander } from "@/lib/fleet/server/command";
import { prisma } from "@/lib/prisma";
import {
  HOUR, NOON, expectLandRules, expectLedgerBalances, giveHolding, key, later, makePilot, outcomes, placeFleet,
  resetDb, setNow, ships, times,
} from "./db-kit";

const onlyRefusals = (errors: unknown[]) => errors.filter((error) => !(error instanceof EconomyError));

async function deadlocks(): Promise<number> {
  await new Promise((resolve) => setTimeout(resolve, 1_500));
  const [row] = await prisma.$queryRaw<{ deadlocks: bigint }[]>`
    SELECT deadlocks FROM pg_stat_database WHERE datname = current_database()`;
  return Number(row.deadlocks);
}

describe.skipIf(!hasTestDb)("fleet commands in parallel (real Postgres)", { timeout: 120_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(expectLedgerBalances);
  afterAll(() => prisma.$disconnect());

  it("refuses a raid over the tonnage limit without using up a raid", async () => {
    const pilot = await makePilot({ ships: { inspector: 200 } });
    const tooBig = raid(pilot, { tier: "picket", ships: ships({ inspector: 151 }), requestKey: key() });
    await expect(tooBig).rejects.toThrow("at most 3,000 tons");
    await raid(pilot, { tier: "picket", ships: ships({ inspector: 150 }), requestKey: key() });
    expect(await prisma.shipyard.findUnique({ where: { pilotId: pilot.pilotId } })).toMatchObject({ raidsToday: 1 });
  });

  it("gives one result when 50 requests settle the same battle", async () => {
    const [owner, attacker, bystander] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, "tithe-mine", { clerk: 100 });
    await placeFleet(attacker, "tithe-mine", { inspector: 100 }, { purpose: "attack", status: "sieging", battleAt: NOON });
    later(HOUR);

    const { ok, errors } = await outcomes(times(50, (i) => openFleetState([owner, attacker, bystander][i % 3])));

    expect(errors).toEqual([]);
    expect(ok).toBe(50);
    const battles = await prisma.fleetBattle.findMany();
    expect(battles).toHaveLength(1);
    expect(battles[0]).toMatchObject({ winner: "attacker", landTaken: true, happenedAt: NOON });
    expect((await prisma.holding.findUnique({ where: { key: "tithe-mine" } }))?.ownerId).toBe(attacker.pilotId);
  });

  it("cannot overspend ore, alloy, credits or ships", async () => {
    const pilot = await makePilot({ ore: 50, credits: 60, alloy: 10, capacity: 60, ships: { inspector: 10 } });

    const { errors } = await outcomes([
      ...times(8, () => smelt(pilot, { ore: 20, requestKey: key() })),
      ...times(8, () => build(pilot, { ship: "clerk", batches: 2, requestKey: key() })),
      ...times(6, () => raid(pilot, { tier: "picket", ships: ships({ inspector: 6 }), requestKey: key() })),
      ...times(6, (i) => launch(pilot, { holdingKey: HOLDINGS[i].key, ships: ships({ inspector: 6 }), requestKey: key() })),
    ]);

    expect(onlyRefusals(errors)).toEqual([]);
    const after = await prisma.pilotState.findUniqueOrThrow({ where: { id: pilot.pilotId }, include: { shipyard: true } });
    const battles = await prisma.fleetBattle.findMany();
    expect(battles.length).toBeLessThanOrEqual(3);
    expect(after.ore).toBe(10 + battles.reduce((sum, battle) => sum + battle.ore, 0));
    expect(after.shipyard).toMatchObject({ capacity: 20 });
    const spent = (await prisma.shipOrder.findMany()).reduce((sum, order) => sum + order.creditSpent, 0);
    expect(after.credits).toBe(60 - spent + battles.reduce((sum, battle) => sum + battle.credits, 0));
    expect(await prisma.fleet.count()).toBeLessThanOrEqual(1);
  });

  it("applies the same request key once for every command", async () => {
    const pilot = await makePilot({ alloy: 50, ships: { inspector: 100 } });
    const [a, b, c, d] = [key(), key(), key(), key()];

    const { errors } = await outcomes([
      ...times(10, () => smelt(pilot, { ore: 5, requestKey: a })),
      ...times(10, () => build(pilot, { ship: "clerk", batches: 1, requestKey: b })),
      ...times(10, () => raid(pilot, { tier: "picket", ships: ships({ inspector: 20 }), requestKey: c })),
      ...times(10, () => launch(pilot, { holdingKey: "tithe-mine", ships: ships({ inspector: 30 }), requestKey: d })),
    ]);

    expect(errors).toEqual([]);
    expect(await prisma.fleetLedger.count({ where: { kind: "smelt" } })).toBe(1);
    expect(await prisma.shipOrder.count()).toBe(1);
    expect(await prisma.fleetBattle.count()).toBe(1);
    expect(await prisma.fleet.count()).toBe(1);
  });

  it("holds the two holding limit against parallel launches", async () => {
    const pilot = await makePilot({ ships: { inspector: 200 } });

    const { ok, errors } = await outcomes(
      HOLDINGS.map(({ key: holdingKey }) => launch(pilot, { holdingKey, ships: ships({ inspector: 5 }), requestKey: key() })),
    );

    expect(ok).toBe(LAND.MAX_HOLDINGS);
    expect(onlyRefusals(errors)).toEqual([]);
    expect(await prisma.fleet.count()).toBe(LAND.MAX_HOLDINGS);
  });

  it("holds the garrison limit against parallel reinforcements", async () => {
    const pilot = await makePilot({ ships: { inspector: 400 } });
    await giveHolding(pilot, "candle-dock", { inspector: 50 });

    const { ok } = await outcomes(
      times(8, () => launch(pilot, { holdingKey: "candle-dock", ships: ships({ inspector: 40 }), requestKey: key() })),
    );

    expect(ok).toBe(2);
  });

  it("delivers ships and lands fleets once", async () => {
    const pilot = await makePilot({ alloy: 50, ships: { inspector: 50 } });
    await build(pilot, { ship: "bailiff", batches: 5, requestKey: key() });
    await launch(pilot, { holdingKey: "tithe-mine", ships: ships({ inspector: 50 }), requestKey: key() });
    const [fleet] = await prisma.fleet.findMany();
    later(600_000);
    await outcomes(times(5, () => recall(pilot, { fleetId: fleet.id })));
    later(HOUR);

    const { errors } = await outcomes(times(20, () => openFleetState(pilot)));

    expect(errors).toEqual([]);
    expect((await openFleetState(pilot)).hangar).toEqual({ clerk: 0, bailiff: 10, inspector: 50 });
  });

  it("collects mine ore once", async () => {
    const pilot = await makePilot({ ore: 0 });
    await giveHolding(pilot, "tithe-mine");
    const { ok } = await outcomes(times(10, () => claimOre(pilot, { holdingKey: "tithe-mine" })));
    expect(ok).toBe(1);
    expect((await prisma.pilotState.findUniqueOrThrow({ where: { id: pilot.pilotId } })).ore).toBe(LAND.MINE_ORE_MAX);
  });

  it("survives an owner deleting their account while the battle settles", async () => {
    for (let round = 0; round < 8; round += 1) {
      setNow(NOON);
      await resetDb();
      const [owner, attacker] = [await makePilot(), await makePilot()];
      await giveHolding(owner, "tithe-mine", { clerk: 100 });
      await placeFleet(attacker, "tithe-mine", { inspector: 140 }, { purpose: "attack", status: "sieging", battleAt: NOON });
      later(HOUR);
      const remove = () => prisma.user.delete({ where: { id: owner.userId } });
      const { errors } = await outcomes([
        ...times(4, () => openFleetState(attacker)), remove().catch(remove), ...times(4, () => openFleetState(attacker)),
      ]);
      expect(errors).toEqual([]);
      expect(await prisma.fleetBattle.count()).toBe(1);
      expect((await prisma.holding.findUnique({ where: { key: "tithe-mine" } }))?.ownerId).toBe(attacker.pilotId);
      await expectLedgerBalances();
    }
  });

  it("gives up cleanly when a lock is held too long", async () => {
    const pilot = await makePilot({ ships: { inspector: 50 } });
    await giveHolding(pilot, "tithe-mine", { inspector: 5 });
    const holder = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "Holding" WHERE "key" = 'tithe-mine' FOR UPDATE`;
        await new Promise((resolve) => setTimeout(resolve, 6_000));
      },
      { timeout: 15_000 },
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    const error = await launch(pilot, { holdingKey: "tithe-mine", ships: ships({ inspector: 5 }), requestKey: key() })
      .then(() => null, (reason: unknown) => reason);
    await holder;
    expect(isLockTimeout(error)).toBe(true);
  });

  it("survives mixed commands from several pilots on the same land without a deadlock", async () => {
    const before = await deadlocks();
    const pilots = await Promise.all(
      times(6, () => makePilot({ alloy: 200, ships: { clerk: 2_000, bailiff: 400, inspector: 150 } })),
    );
    const land = HOLDINGS.slice(0, 3).map((holding) => holding.key);
    await giveHolding(pilots[0], land[0], { inspector: 40 });
    await giveHolding(pilots[1], land[1], { bailiff: 60 });

    const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
    const act = async (who: Commander): Promise<unknown> => {
      const holdingKey = pick(land);
      const fleets = await prisma.fleet.findMany({ where: { pilotId: who.pilotId }, select: { id: true } });
      const force = ships({ clerk: pick([0, 200]), bailiff: pick([20, 60]), inspector: pick([5, 30]) });
      return pick([
        () => launch(who, { holdingKey, ships: force, requestKey: key() }),
        () => launch(who, { holdingKey, ships: force, requestKey: key() }),
        () => recall(who, { fleetId: fleets.length > 0 ? pick(fleets).id : "none" }),
        () => abandon(who, { holdingKey }),
        () => claimOre(who, { holdingKey }),
        () => setDefenceHour(who, { holdingKey, hour: pick([3, 12, 20]) }),
        () => smelt(who, { ore: 5, requestKey: key() }),
        () => build(who, { ship: "clerk", batches: 3, requestKey: key() }),
        () => raid(who, { tier: "convoy", ships: force, requestKey: key() }),
        () => openFleetState(who),
      ])();
    };

    for (let round = 0; round < 14; round += 1) {
      const { errors } = await outcomes(times(30, (i) => act(pilots[i % pilots.length])));
      expect(onlyRefusals(errors)).toEqual([]);
      later(pick([0.4, 1, 5, 24]) * HOUR);
      await prisma.holding.updateMany({ where: { ownerId: { not: null } }, data: { piratesAt: pick([new Date(), null]) } });
    }
    await outcomes(pilots.map((pilot) => openFleetState(pilot)));

    expect(await prisma.fleetBattle.count({ where: { kind: "invasion" } })).toBeGreaterThan(0);
    expect(await prisma.fleetBattle.count({ where: { attackerId: null } })).toBeGreaterThan(0);
    await expectLandRules();
    expect(await deadlocks()).toBe(before);
  });
});
