import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/lib/economy";
import { isLockTimeout, sqlState } from "@/lib/fleet/server/db";
import { recall } from "@/lib/fleet/server/land";
import { launch } from "@/lib/fleet/server/launch";
import { raid } from "@/lib/fleet/server/raid";
import { openFleetState } from "@/lib/fleet/server/state";
import { build, smelt } from "@/lib/fleet/server/yard";
import { prisma } from "@/lib/prisma";
import {
  HOUR, NOON, expectLedgerBalances, giveHolding, key, later, makePilot, placeFleet, resetDb, setNow, ships,
} from "./db-kit";

const MINE = "tithe-mine";
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const reasonOf = (work: Promise<unknown>) => work.then(() => null, (reason: unknown) => reason);

/** Runs `work` while another transaction holds the holding. */
async function whileLocked<T>(holdingKey: string, work: () => Promise<T>, ms = 1_500): Promise<T> {
  const holder = prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "Holding" WHERE "key" = ${holdingKey} FOR UPDATE`;
      await pause(ms);
    },
    { timeout: 15_000 },
  );
  await pause(200);
  try {
    return await work();
  } finally {
    await holder;
  }
}

describe.skipIf(!hasTestDb)("locks, broken holdings and driver errors (real Postgres)", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(expectLedgerBalances);
  afterAll(() => prisma.$disconnect());

  it("reads past a holding that another request is settling", async () => {
    const [owner, attacker] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(attacker, MINE, { inspector: 140 }, { purpose: "attack", status: "sieging", battleAt: NOON });
    later(HOUR);

    await whileLocked(MINE, async () => {
      const start = performance.now();
      const state = await openFleetState(owner);
      expect(performance.now() - start).toBeLessThan(1_000);
      expect(state.reports).toEqual([]);
    });

    expect((await openFleetState(owner)).reports).toHaveLength(1);
  });

  it("makes a command wait for the battle that a read would skip", async () => {
    const [owner, attacker] = [await makePilot({ ships: { clerk: 10 } }), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(attacker, MINE, { inspector: 140 }, { purpose: "attack", status: "sieging", battleAt: NOON });
    later(HOUR);
    const order = { holdingKey: MINE, ships: ships({ clerk: 10 }), requestKey: key() };
    // The land is lost in the battle, so ten clerks are now a token attack, not a reinforcement.
    expect(await whileLocked(MINE, () => reasonOf(launch(owner, order)))).toMatchObject({
      message: expect.stringContaining("at least 100 tons"),
    });
  });

  it("keeps the yard open when one holding cannot be settled, and tries it again after a minute", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const pilot = await makePilot({ alloy: 50, ships: { inspector: 50 } });
    const rival = await makePilot();
    await giveHolding(pilot, MINE, { inspector: 5 });
    // An impossible hour makes every attempt to start this siege fail.
    await prisma.holding.update({ where: { key: MINE }, data: { pendingDefenceHour: 99, pendingDefenceHourAt: NOON } });
    await placeFleet(rival, MINE, { clerk: 200 }, { purpose: "attack", status: "travelling", arrivesAt: NOON });
    await placeFleet(rival, "ghost-land", { clerk: 200 }, { purpose: "attack", status: "travelling", arrivesAt: NOON });
    await placeFleet(rival, "candle-dock", { inspector: 140 }, { purpose: "attack", status: "travelling", arrivesAt: NOON });
    later(1_000);

    await smelt(pilot, { ore: 5, requestKey: key() });
    await build(pilot, { ship: "clerk", batches: 1, requestKey: key() });
    await raid(pilot, { tier: "picket", ships: ships({ inspector: 40 }), requestKey: key() });
    expect((await openFleetState(pilot)).incoming).toMatchObject([{ holdingKey: MINE }]);
    expect(await reasonOf(launch(pilot, { holdingKey: MINE, ships: ships({ inspector: 1 }), requestKey: key() })))
      .toMatchObject({ status: 503 });
    const ghost = await prisma.fleet.findFirstOrThrow({ where: { holdingKey: "ghost-land" } });
    expect(await reasonOf(recall(rival, { fleetId: ghost.id }))).toMatchObject({ status: 503 });
    expect(await prisma.holding.findUnique({ where: { key: "candle-dock" } })).toMatchObject({ ownerId: rival.pilotId });
    const settling = log.mock.calls.filter(([message]) => String(message).includes("could not settle"));
    expect(settling.map(([, detail]) => detail.key).sort()).toEqual(["ghost-land", MINE]);

    await prisma.holding.update({ where: { key: MINE }, data: { pendingDefenceHour: null, pendingDefenceHourAt: null } });
    await openFleetState(pilot);
    expect(await prisma.fleet.count({ where: { holdingKey: MINE, status: "sieging" } })).toBe(0);
    later(61_000);
    await openFleetState(pilot);
    expect(await prisma.fleet.count({ where: { holdingKey: MINE, status: "sieging" } })).toBe(1);
  });

  it("gives no capacity for a broken place once its fate is open, and never blocks its owner", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const [pilot, rival] = [await makePilot({ capacity: 0 }), await makePilot()];
    await giveHolding(pilot, "wick-relay", { inspector: 5 });
    await giveHolding(pilot, "candle-dock", { inspector: 5 });
    await prisma.holding.update({ where: { key: "wick-relay" }, data: { pendingDefenceHour: 99, pendingDefenceHourAt: NOON } });
    await placeFleet(rival, "wick-relay", { clerk: 200 }, { purpose: "attack", status: "travelling", arrivesAt: new Date(NOON.getTime() + 24 * HOUR) });
    later(3 * 24 * HOUR);
    // Three days at 60, three for the sound place, one for the broken one.
    expect((await openFleetState(pilot)).capacity).toBe(3 * 60 + 3 * 10 + 10);
    await expect(smelt(pilot, { ore: 221, requestKey: key() })).rejects.toThrow("220 ore");
    await smelt(pilot, { ore: 220, requestKey: key() });
    later(24 * HOUR);
    await smelt(pilot, { ore: 70, requestKey: key() });
  });

  it("holds up smelting, but not a ship order, when the pilot's land stays locked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const [pilot, rival] = [await makePilot({ alloy: 1 }), await makePilot()];
    await giveHolding(pilot, MINE, { inspector: 5 });
    await placeFleet(rival, MINE, { clerk: 200 }, { purpose: "attack", status: "travelling", arrivesAt: NOON });
    await whileLocked(MINE, () => build(pilot, { ship: "clerk", batches: 1, requestKey: key() }), 6_000);
    const order = { ore: 5, requestKey: key() };
    expect(await whileLocked(MINE, () => reasonOf(smelt(pilot, order)), 6_000))
      .toMatchObject({ status: 503, message: expect.stringContaining("Try again in a moment") });
    expect(await openFleetState(pilot)).toMatchObject({ alloy: 0, ore: 1_000 });
    await smelt(pilot, order);
    // Being busy is not being broken: the next read settles it at once.
    await openFleetState(pilot);
    expect(await prisma.fleet.count({ where: { holdingKey: MINE, status: "sieging" } })).toBe(1);
  });

  describe("error codes from the driver in use", () => {
    const keys = ["tithe-mine", "candle-dock"] as const;
    type Touch = (tx: Db, holdingKey: string) => Promise<unknown>;
    const ways: [string, Touch][] = [
      ["raw SQL", (tx, holdingKey) => tx.$queryRaw`SELECT 1 FROM "Holding" WHERE "key" = ${holdingKey} FOR UPDATE`],
      ["a normal write", (tx, holdingKey) => tx.holding.update({ where: { key: holdingKey }, data: { oreClaimedAt: new Date() } })],
    ];
    beforeEach(() => prisma.holding.createMany({ data: keys.map((holdingKey) => ({ key: holdingKey })) }));

    it.each(ways)("recognises a lock timeout from %s", async (_name, touch) => {
      const error = await whileLocked(keys[0], () => reasonOf(prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '200ms'`;
        await touch(tx, keys[0]);
      })));
      expect(isLockTimeout(error)).toBe(true);
    });

    it.each(ways)("recognises a deadlock from %s", async (_name, touch) => {
      const cross = (first: string, second: string) => reasonOf(prisma.$transaction(async (tx) => {
        await touch(tx, first);
        await pause(300);
        await touch(tx, second);
      }, { timeout: 10_000 }));
      const errors = await Promise.all([cross(keys[0], keys[1]), cross(keys[1], keys[0])]);
      expect(errors.filter(Boolean).map(sqlState)).toEqual(["40P01"]);
    });

    it.each(ways)("recognises a serialization failure from %s", async (_name, touch) => {
      const error = await reasonOf(prisma.$transaction(async (tx) => {
        await tx.holding.findMany();
        await touch(prisma, keys[0]);
        await prisma.holding.update({ where: { key: keys[0] }, data: { capturedAt: new Date() } });
        await touch(tx, keys[0]);
      }, { isolationLevel: "RepeatableRead" }));
      expect(sqlState(error)).toBe("40001");
    });
  });
});
