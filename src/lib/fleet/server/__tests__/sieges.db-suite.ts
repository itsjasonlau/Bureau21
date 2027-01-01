import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { LAND } from "@/lib/fleet/config";
import type { Commander } from "@/lib/fleet/server/command";
import { recall } from "@/lib/fleet/server/land";
import { openFleetState } from "@/lib/fleet/server/state";
import { prisma } from "@/lib/prisma";
import {
  HOUR, NOON, expectLandRules, expectLedgerBalances, giveHolding, makePilot, placeFleet, resetDb, setNow, ships,
} from "./db-kit";

const MINE = "tithe-mine";
const at = (hours: number) => new Date(NOON.getTime() + hours * HOUR);
const holding = () => prisma.holding.findUniqueOrThrow({ where: { key: MINE } });
const fleetOf = ({ pilotId }: Commander) => prisma.fleet.findFirstOrThrow({ where: { pilotId } });
const siege = (hours: number) => ({ purpose: "attack", status: "sieging", battleAt: at(hours) });

describe.skipIf(!hasTestDb)("several besiegers (real Postgres)", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(async () => {
    await expectLedgerBalances();
    await expectLandRules();
  });
  afterAll(() => prisma.$disconnect());

  it("sends the heaviest besieger in and makes the rest wait a day", async () => {
    const [owner, small, big] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { inspector: 150 });
    await placeFleet(small, MINE, { clerk: 100 }, siege(8));
    await placeFleet(big, MINE, { clerk: 300 }, siege(8));
    setNow(at(9));
    await openFleetState(owner);
    expect(await prisma.fleetBattle.findMany()).toMatchObject([{ attackerId: big.pilotId, winner: "defender" }]);
    expect(await fleetOf(small)).toMatchObject({ status: "sieging", battleAt: at(32), passedOver: 1 });
    expect(await fleetOf(big)).toMatchObject({ status: "returning", returnsAt: at(9) });
  });

  it("does not pass over a besieger due on a later day when another is beaten", async () => {
    const [owner, beaten, later] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, "tithe-mine", { inspector: 140 });
    const due = (hours: number) => ({ purpose: "attack", status: "sieging", battleAt: new Date(NOON.getTime() + hours * HOUR) });
    await placeFleet(beaten, "tithe-mine", { clerk: 100 }, due(8));
    await placeFleet(later, "tithe-mine", { clerk: 100 }, due(32));
    setNow(new Date(NOON.getTime() + 9 * HOUR));
    expect((await openFleetState(owner)).reports).toMatchObject([{ winner: "defender" }]);
    expect(await prisma.fleet.findFirst({ where: { pilotId: later.pilotId } })).toMatchObject({
      status: "sieging", passedOver: 0, battleAt: due(32).battleAt,
    });
  });

  it("lets a besieger leave only after it has been passed over", async () => {
    const [owner, small, big] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { inspector: 150 });
    await placeFleet(small, MINE, { clerk: 100 }, siege(8));
    await placeFleet(big, MINE, { clerk: 300 }, siege(8));
    const fleet = await fleetOf(small);
    expect((await openFleetState(small)).fleets[0].canRecall).toBe(false);
    await expect(recall(small, { fleetId: fleet.id })).rejects.toMatchObject({ status: 409 });

    setNow(at(9));
    expect((await openFleetState(small)).fleets[0]).toMatchObject({ status: "sieging", canRecall: true });
    await recall(small, { fleetId: fleet.id });
    expect(await fleetOf(small)).toMatchObject({ status: "returning", battleAt: null, returnsAt: at(10) });
    setNow(at(33));
    expect((await openFleetState(small)).hangar).toEqual(ships({ clerk: 100 }));
    expect(await prisma.fleetBattle.count()).toBe(1);
  });

  it("keeps other besiegers in place after a capture, due when the new protection ends", async () => {
    const [owner, winner, early, late] = [await makePilot(), await makePilot({ name: "Winner" }), await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(winner, MINE, { inspector: 140 }, siege(8));
    await placeFleet(late, MINE, { clerk: 200 }, { ...siege(32), arrivesAt: at(7) });
    await placeFleet(early, MINE, { clerk: 200 }, { ...siege(8), arrivesAt: at(-1) });
    const inFlight = { purpose: "garrison", status: "travelling", departedAt: at(7.5), arrivesAt: at(8.5) };
    await placeFleet(owner, MINE, { bailiff: 20 }, inFlight);

    setNow(at(8.25));
    const state = await openFleetState(winner);
    expect(await holding()).toMatchObject({ ownerId: winner.pilotId, protectedUntil: at(80) });
    for (const other of [early, late]) {
      expect(await fleetOf(other)).toMatchObject({ status: "sieging", battleAt: at(80), passedOver: 1 });
    }
    expect((await openFleetState(late)).fleets[0].canRecall).toBe(true);
    // Two besiegers, and not the old owner's reinforcements.
    expect(state.incoming).toMatchObject([
      { status: "sieging", battleAt: at(80).toISOString(), arrivesAt: at(-1).toISOString() },
      { status: "sieging", battleAt: at(80).toISOString(), arrivesAt: at(7).toISOString() },
    ]);
    expect(state.fleets).toMatchObject([{ status: "garrison", canRecall: false }]);
    await expect(recall(winner, { fleetId: state.fleets[0].id })).rejects.toThrow("under siege");

    setNow(at(80));
    await openFleetState(winner);
    const second = await prisma.fleetBattle.findFirstOrThrow({ orderBy: { happenedAt: "desc" } });
    expect(second).toMatchObject({ attackerId: early.pilotId, defenderId: winner.pilotId, happenedAt: at(80) });
    const home = await prisma.fleet.findMany({ where: { pilotId: owner.pilotId }, orderBy: { returnsAt: "asc" } });
    expect(home).toMatchObject([{ returnsAt: at(9) }, { returnsAt: at(9.5) }]);
  });

  it.each([
    ["a day when a token garrison is beaten", { clerk: LAND.MIN_ATTACK_TONS - 1 }, 32],
    ["three days when a real garrison is beaten", { clerk: LAND.MIN_ATTACK_TONS }, 80],
  ])("protects new land for %s", async (_name, garrison, until) => {
    const [owner, winner, other] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, garrison);
    await placeFleet(winner, MINE, { inspector: 140 }, siege(8));
    await placeFleet(other, MINE, { clerk: 100 }, siege(8));
    setNow(at(9));
    await openFleetState(owner);
    expect(await holding()).toMatchObject({ ownerId: winner.pilotId, protectedUntil: at(until) });
    expect(await fleetOf(other)).toMatchObject({ battleAt: at(until) });
  });

  it("moves the winner's own second besieger into the garrison, or home when it does not fit", async () => {
    const [owner, winner] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(winner, MINE, { inspector: 140 }, siege(8));
    await placeFleet(winner, MINE, { clerk: 100 }, siege(8));
    await placeFleet(winner, MINE, { bailiff: 500 }, siege(32));
    setNow(at(8.5));
    const { fleets, incoming } = await openFleetState(winner);
    expect(incoming).toEqual([]);
    expect(fleets.map((fleet) => fleet.status).sort()).toEqual(["garrison", "returning"]);
    expect(fleets.find((fleet) => fleet.status === "garrison")?.ships.clerk).toBe(100);
    expect(fleets.find((fleet) => fleet.status === "returning")?.ships.bailiff).toBe(500);
  });

  it("does not fight a battle for a besieger that already owns the land", async () => {
    const owner = await makePilot();
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(owner, MINE, { clerk: 50 }, siege(8));
    setNow(at(9));
    expect((await openFleetState(owner)).fleets).toMatchObject([{ status: "garrison", tons: 150 }]);
    expect(await prisma.fleetBattle.count()).toBe(0);
  });
});
