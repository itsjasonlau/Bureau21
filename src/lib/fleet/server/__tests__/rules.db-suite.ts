import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { LAND, RAIDS } from "@/lib/fleet/config";
import { abandon, claimOre, recall, setDefenceHour } from "@/lib/fleet/server/land";
import { launch } from "@/lib/fleet/server/launch";
import { raid } from "@/lib/fleet/server/raid";
import { markReportSeen, openFleetState } from "@/lib/fleet/server/state";
import { build, smelt } from "@/lib/fleet/server/yard";
import { INT32_MAX } from "@/lib/int32";
import { prisma } from "@/lib/prisma";
import {
  HOUR, NOON, expectLandRules, expectLedgerBalances, giveHolding, key, later, makePilot, placeFleet, resetDb, setNow,
  ships, shipsOf,
} from "./db-kit";

const MINE = "tithe-mine";
const at = (hours: number) => new Date(NOON.getTime() + hours * HOUR);
const holding = () => prisma.holding.findUniqueOrThrow({ where: { key: MINE } });
const fleetOf = (pilotId: string) => prisma.fleet.findFirst({ where: { pilotId } });

describe.skipIf(!hasTestDb)("fleet rules (real Postgres)", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(async () => {
    await expectLedgerBalances();
    await expectLandRules();
  });
  afterAll(() => prisma.$disconnect());

  it("smelts ore, builds in order and delivers when due", async () => {
    const pilot = await makePilot({ ore: 100, credits: 1_000 });
    await smelt(pilot, { ore: 50, requestKey: key() });
    await expect(smelt(pilot, { ore: 20, requestKey: key() })).rejects.toThrow("10 ore");
    await build(pilot, { ship: "inspector", batches: 5, requestKey: key() });
    await build(pilot, { ship: "clerk", batches: 5, requestKey: key() });
    later(3 * 60_000);
    const state = await openFleetState(pilot);
    expect(state.hangar).toEqual(ships({ inspector: 5 }));
    expect(state.orders).toMatchObject([{ ship: "clerk", completesAt: new Date(NOON.getTime() + 13 * 60_000).toISOString() }]);
    expect(state).toMatchObject({ ore: 50, credits: 700, alloy: 35, dockUsed: 150 });
  });

  it("pays a raid, repeats it for the same key, and stops after three until midnight in Hong Kong", async () => {
    const pilot = await makePilot({ ore: 0, credits: 0, ships: { inspector: 200 } });
    const order = { tier: "picket" as const, ships: ships({ inspector: 150 }), requestKey: key() };
    const first = await raid(pilot, order);
    expect((await raid(pilot, order)).id).toBe(first.id);
    await raid(pilot, { ...order, ships: ships({ inspector: 50 }), requestKey: key() });
    await raid(pilot, { ...order, ships: ships({ inspector: 50 }), requestKey: key() });
    await expect(raid(pilot, { ...order, ships: ships({ inspector: 50 }), requestKey: key() })).rejects.toThrow("all 3 raids");
    await expect(smelt(pilot, { ore: 1, requestKey: order.requestKey })).rejects.toMatchObject({ status: 409 });
    expect(await openFleetState(pilot)).toMatchObject({ credits: 3 * RAIDS.picket.credits, ore: 3 * RAIDS.picket.ore, raidsLeft: 0 });
    later(12 * HOUR);
    expect((await openFleetState(pilot)).raidsLeft).toBe(3);
  });

  it("opens land only after a raid is won, and counts lost raids toward the day", async () => {
    const pilot = await makePilot({ ships: { inspector: 300 } });
    await prisma.shipyard.update({ where: { pilotId: pilot.pilotId }, data: { raidsFinished: 0 } });
    const go = (inspector: number, tier: "picket" | "flotilla") =>
      raid(pilot, { tier, ships: ships({ inspector }), requestKey: key() });
    const attack = { holdingKey: MINE, ships: ships({ inspector: 10 }) };

    expect((await go(1, "flotilla")).winner).toBe("defender");
    expect(await openFleetState(pilot)).toMatchObject({ raidsLeft: 2, landBlockedReason: expect.any(String) });
    await expect(launch(pilot, { ...attack, requestKey: key() })).rejects.toMatchObject({ status: 403 });

    expect((await go(150, "picket")).winner).toBe("attacker");
    expect(await openFleetState(pilot)).toMatchObject({ raidsLeft: 1, landBlockedReason: null });
    await launch(pilot, { ...attack, requestKey: key() });
  });

  it("caps raid pay at the largest stored number", async () => {
    const pilot = await makePilot({ credits: INT32_MAX - 5, ore: INT32_MAX - 1, alloy: INT32_MAX, ships: { inspector: 200 } });
    const battle = await raid(pilot, { tier: "flotilla", ships: ships({ inspector: 150 }), requestKey: key() });
    expect(battle).toMatchObject({ credits: 5, ore: 1, attackerAlloy: 0 });
  });

  it("pays nothing for a lost armada raid, and writes no prize row", async () => {
    const pilot = await makePilot({ ore: 0, credits: 0, ships: { clerk: 10 } });
    expect(await raid(pilot, { tier: "armada", ships: ships({ clerk: 10 }), requestKey: key() }))
      .toMatchObject({ winner: "defender", alloy: 0, credits: 0, ore: 0 });
    expect(await openFleetState(pilot)).toMatchObject({ alloy: 0, credits: 0, ore: 0 });
    expect(await prisma.fleetLedger.count({ where: { pilotId: pilot.pilotId, kind: "prize" } })).toBe(0);
  });

  it("pays the armada prize in alloy, with its own ledger row, up to the largest stored number", async () => {
    const won = async (alloy: number) => {
      for (;;) {
        await resetDb();
        const pilot = await makePilot({ alloy, ships: { clerk: 1_000, bailiff: 200, inspector: 50 } });
        const order = { tier: "armada" as const, ships: ships({ clerk: 1_000, bailiff: 200, inspector: 50 }), requestKey: key() };
        const battle = await raid(pilot, order);
        expect((await raid(pilot, order)).id).toBe(battle.id);
        const prizes = await prisma.fleetLedger.findMany({ where: { kind: "prize" } });
        if (battle.winner === "attacker") return { pilot, battle, prizes };
        expect(battle).toMatchObject({ alloy: 0, credits: 0 });
        expect(prizes).toEqual([]);
      }
    };
    const paid = await won(0);
    expect(paid.battle).toMatchObject({ place: "Pirate armada", alloy: 5, credits: 4_000, ore: 20 });
    expect(paid.prizes).toMatchObject([{ itemKey: "alloy", delta: 5, refId: paid.battle.id }]);
    expect((await openFleetState(paid.pilot)).reports[0]).toMatchObject({
      alloyGained: 5, alloyRecovered: paid.battle.attackerAlloy, isPirateAttack: false,
    });
    const full = await won(INT32_MAX);
    expect(full.battle).toMatchObject({ alloy: 0, attackerAlloy: 0 });
    expect(full.prizes).toEqual([]);
  });

  it("takes pirate land on arrival, as of the arrival", async () => {
    const pilot = await makePilot({ ships: { inspector: 150 } });
    await launch(pilot, { holdingKey: MINE, ships: ships({ inspector: 150 }), requestKey: key() });
    later(5 * HOUR);
    await openFleetState(pilot);
    expect(await holding()).toMatchObject({ ownerId: pilot.pilotId, capturedAt: at(1), protectedUntil: at(73), oreClaimedAt: at(1) });
    expect(await fleetOf(pilot.pilotId)).toMatchObject({ status: "garrison", purpose: "garrison" });
  });

  it("hides the attacker's ships until the battle, then settles it at the defence hour", async () => {
    const owner = await makePilot({ name: "Keeper" });
    const attacker = await makePilot({ name: "Raider", ships: { inspector: 137 } });
    await giveHolding(owner, MINE, { clerk: 100 });
    await launch(attacker, { holdingKey: MINE, ships: ships({ inspector: 137 }), requestKey: key() });
    const fleet = await fleetOf(attacker.pilotId);

    for (const hours of [0, 2]) {
      setNow(at(hours));
      const state = await openFleetState(owner);
      expect(Object.keys(state.incoming[0]).sort()).toEqual(["arrivesAt", "attackerName", "battleAt", "holdingKey", "size", "status"]);
      expect(state.incoming[0]).toMatchObject({ attackerName: "Raider", battleAt: at(32).toISOString(), size: "large" });
      expect(JSON.stringify(state)).not.toContain(fleet!.id);
      expect(JSON.stringify(state)).not.toMatch(/\b(137|2740)\b/);
    }
    await expect(recall(attacker, { fleetId: fleet!.id })).rejects.toThrow("siege has begun");
    const garrison = await fleetOf(owner.pilotId);
    await expect(recall(owner, { fleetId: garrison!.id })).rejects.toThrow("under siege");
    await expect(abandon(owner, { holdingKey: MINE })).rejects.toThrow("under siege");

    setNow(at(200));
    const state = await openFleetState(owner);
    expect(state.reports[0]).toMatchObject({ you: "defender", landTaken: true, happenedAt: at(32).toISOString() });
    expect(await holding()).toMatchObject({ ownerId: attacker.pilotId, protectedUntil: at(32 + 72) });
    expect(state.fleets).toEqual([]);
    expect(state.hangar.clerk).toBeGreaterThan(0);
    await markReportSeen(owner, { battleId: state.reports[0].id });
    expect((await openFleetState(owner)).reports[0].seen).toBe(true);
    expect((await openFleetState(attacker)).reports[0].seen).toBe(false);
  });

  it("takes an empty holding without a fight, with a day of protection", async () => {
    const [owner, attacker] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE);
    await placeFleet(attacker, MINE, { clerk: 100 }, { purpose: "attack", status: "sieging", battleAt: at(8) });
    setNow(at(9));
    await openFleetState(owner);
    expect(await holding()).toMatchObject({ ownerId: attacker.pilotId, protectedUntil: at(32) });
    expect(await shipsOf(attacker)).toEqual(ships({ clerk: 100 }));
  });

  it("counts reinforcements under way, merges them on arrival and turns back what does not fit", async () => {
    const pilot = await makePilot({ ships: { inspector: 100 } });
    await giveHolding(pilot, MINE, { inspector: 100 });
    await launch(pilot, { holdingKey: MINE, ships: ships({ inspector: 40 }), requestKey: key() });
    await expect(launch(pilot, { holdingKey: MINE, ships: ships({ inspector: 11 }), requestKey: key() })).rejects.toThrow("room for 200 more");
    await placeFleet(pilot, MINE, { inspector: 20 }, { purpose: "garrison", status: "travelling", departedAt: at(0), arrivesAt: at(2) });
    setNow(at(2));
    const state = await openFleetState(pilot);
    expect(state.fleets).toMatchObject([{ status: "garrison", tons: 2_800 }, { status: "returning", tons: 400 }]);
    expect(state.holdings[0].garrison).toEqual(ships({ inspector: 140 }));
  });

  it("recalls a fleet on its way, and lets a garrison leave when nobody is besieging", async () => {
    const pilot = await makePilot({ ships: { inspector: 50 } });
    await giveHolding(pilot, "candle-dock", { clerk: 10 });
    const garrison = await fleetOf(pilot.pilotId);
    await launch(pilot, { holdingKey: MINE, ships: ships({ inspector: 50 }), requestKey: key() });
    const attack = await prisma.fleet.findFirstOrThrow({ where: { purpose: "attack" } });
    setNow(at(0.25));
    await recall(pilot, { fleetId: attack.id });
    await recall(pilot, { fleetId: garrison!.id });
    await expect(recall(pilot, { fleetId: attack.id })).rejects.toThrow("already on its way home");
    expect(await prisma.fleet.findUnique({ where: { id: attack.id } })).toMatchObject({ returnsAt: at(0.5) });
    expect(await prisma.fleet.findUnique({ where: { id: garrison!.id } })).toMatchObject({ returnsAt: at(1.25) });
  });

  it("does not let a fleet be recalled once it has arrived, even if nobody had looked", async () => {
    const [owner, attacker] = [await makePilot(), await makePilot({ ships: { inspector: 10 } })];
    await giveHolding(owner, MINE, { clerk: 10 });
    await launch(attacker, { holdingKey: MINE, ships: ships({ inspector: 10 }), requestKey: key() });
    const fleet = await fleetOf(attacker.pilotId);
    setNow(at(1));
    await expect(recall(attacker, { fleetId: fleet!.id })).rejects.toThrow("siege has begun");
    await expect(recall(owner, { fleetId: fleet!.id })).rejects.toMatchObject({ status: 404 });
  });

  it("gives land back to the pirates and sends everyone home when it is abandoned", async () => {
    const pilot = await makePilot({ ships: { clerk: 50 } });
    await giveHolding(pilot, MINE, { inspector: 10 });
    await launch(pilot, { holdingKey: MINE, ships: ships({ clerk: 50 }), requestKey: key() });
    await abandon(pilot, { holdingKey: MINE });
    setNow(at(1));
    const state = await openFleetState(pilot);
    expect(state.hangar).toEqual(ships({ clerk: 50, inspector: 10 }));
    expect(state.holdings[0]).toMatchObject({ owner: null, pirateTons: 300, garrison: null });
  });

  it("keeps a battle time already set when the defence hour changes", async () => {
    const [owner, attacker] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { inspector: 100 });
    await placeFleet(attacker, MINE, { clerk: 100 }, { purpose: "attack", status: "sieging", battleAt: at(80) });
    await setDefenceHour(owner, { holdingKey: MINE, hour: 3 });
    expect(await holding()).toMatchObject({ defenceHour: 20, pendingDefenceHour: 3, pendingDefenceHourAt: at(72) });
    setNow(at(73));
    expect((await openFleetState(owner)).holdings[0]).toMatchObject({ defenceHour: 3, nextDefenceHour: null });
    expect(await fleetOf(attacker.pilotId)).toMatchObject({ battleAt: at(80) });
    await setDefenceHour(owner, { holdingKey: MINE, hour: 5 });
    expect(await holding()).toMatchObject({ defenceHour: 3, pendingDefenceHour: 5 });
    await setDefenceHour(owner, { holdingKey: MINE, hour: 3 });
    expect(await holding()).toMatchObject({ defenceHour: 3, pendingDefenceHour: null });
  });

  it("does not lose mine ore to a full hold", async () => {
    const pilot = await makePilot({ ore: INT32_MAX });
    await giveHolding(pilot, MINE);
    const before = await holding();
    await expect(claimOre(pilot, { holdingKey: MINE })).rejects.toThrow("cannot carry");
    expect(await holding()).toEqual(before);
  });

  it("carries on when the owner or an attacker deletes their account", async () => {
    const [owner, attacker, ghost] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { inspector: 50 });
    await placeFleet(attacker, MINE, { inspector: 140 }, { purpose: "attack", status: "sieging", battleAt: at(8) });
    await placeFleet(ghost, MINE, { inspector: 150 }, { purpose: "attack", status: "sieging", battleAt: at(8) });
    await prisma.user.delete({ where: { id: owner.userId } });
    await prisma.user.delete({ where: { id: ghost.userId } });
    setNow(at(9));
    const state = await openFleetState(attacker);
    expect(state.reports).toMatchObject([{ defenderName: "Pirates", landTaken: true }]);
    expect(state.holdings[0].owner).toMatchObject({ isYou: true });
  });

  it("sends a winner home without the land when they already hold the limit", async () => {
    const [owner, attacker] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 20 });
    await giveHolding(attacker, "candle-dock");
    await giveHolding(attacker, "wick-relay");
    await placeFleet(attacker, MINE, { inspector: 140 }, { purpose: "attack", status: "sieging", battleAt: at(8) });
    setNow(at(8.5));
    await openFleetState(owner);
    expect(await holding()).toMatchObject({ ownerId: owner.pilotId });
    expect(await prisma.fleetBattle.findFirst()).toMatchObject({ winner: "attacker", landTaken: false });
    expect(await prisma.fleet.findFirst({ where: { pilotId: attacker.pilotId } })).toMatchObject({ status: "returning" });
    expect(LAND.MAX_HOLDINGS).toBe(2);
  });

  it("refuses land to new accounts, token fleets and a second attack on the same place", async () => {
    const pilot = await makePilot({ ships: { inspector: 200, clerk: 99 } });
    const go = (counts: object) => launch(pilot, { holdingKey: MINE, ships: ships(counts), requestKey: key() });
    await expect(go({ clerk: 99 })).rejects.toThrow("at least 100 tons");
    await expect(go({ inspector: 151 })).rejects.toThrow("at most 3,000 tons");
    await expect(go({})).rejects.toThrow("Choose some ships");
    await go({ inspector: 5 });
    await expect(go({ inspector: 5 })).rejects.toThrow("already have a fleet");
    await prisma.user.update({ where: { id: pilot.userId }, data: { createdAt: at(-1) } });
    await expect(launch(pilot, { holdingKey: "candle-dock", ships: ships({ inspector: 5 }), requestKey: key() })).rejects.toMatchObject({ status: 403 });
    await expect(launch(pilot, { holdingKey: "nowhere", ships: ships({ inspector: 5 }), requestKey: key() })).rejects.toMatchObject({ status: 404 });
  });
});
