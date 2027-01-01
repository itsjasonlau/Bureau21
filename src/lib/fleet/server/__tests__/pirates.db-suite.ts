import { hasTestDb } from "./db-env";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { EconomyError } from "@/lib/economy";
import { abandon, recall, setDefenceHour } from "@/lib/fleet/server/land";
import { launch } from "@/lib/fleet/server/launch";
import { hasUnsettled } from "@/lib/fleet/server/settle";
import { openFleetState } from "@/lib/fleet/server/state";
import { toCounts } from "@/lib/fleet/server/store";
import { smelt } from "@/lib/fleet/server/yard";
import type { Commander } from "@/lib/fleet/server/command";
import { pirateAttackTons, tonsOf } from "@/lib/fleet/rules";
import type { BattleOutcome } from "@/lib/fleet/types";
import { prisma } from "@/lib/prisma";
import {
  HOUR, NOON, expectLandRules, expectLedgerBalances, giveHolding, key, makePilot, outcomes, placeFleet, resetDb, setNow,
  ships, times,
} from "./db-kit";

const MINE = "tithe-mine";
const DAY = 24;
/** Even thirds of 600 tons. This mix beats any pirate mix at 80%. */
const MIXED = { clerk: 200, bailiff: 40, inspector: 10 };
const at = (hours: number) => new Date(NOON.getTime() + hours * HOUR);
const holding = () => prisma.holding.findUniqueOrThrow({ where: { key: MINE } });
const piratesAt = (hours: number) => prisma.holding.update({ where: { key: MINE }, data: { piratesAt: at(hours) } });
const battles = () => prisma.fleetBattle.findMany({ orderBy: { happenedAt: "asc" } });
const siege = (hours: number) => ({ purpose: "attack", status: "sieging", battleAt: at(hours) });
const garrisonOf = ({ pilotId }: Commander) =>
  prisma.fleet.findFirst({ where: { pilotId, status: "garrison" }, include: { stacks: true } });

describe.skipIf(!hasTestDb)("pirate attacks (real Postgres)", { timeout: 120_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterEach(async () => {
    await expectLedgerBalances();
    await expectLandRules();
  });
  afterAll(() => prisma.$disconnect());

  it("are set a week after the land is taken, and shown to the owner two days ahead", async () => {
    const pilot = await makePilot({ ships: { inspector: 150 } });
    const other = await makePilot();
    await launch(pilot, { holdingKey: MINE, ships: ships({ inspector: 150 }), requestKey: key() });
    setNow(at(1));
    const due = at(1 + 7 * DAY + 7);
    expect((await openFleetState(pilot)).holdings[0].nextPirateAttackAt).toBe(due.toISOString());
    expect((await openFleetState(other)).holdings[0].nextPirateAttackAt).toBeNull();

    setNow(new Date(due.getTime() - 2 * DAY * HOUR - 1));
    expect((await openFleetState(pilot)).incoming).toEqual([]);
    setNow(new Date(due.getTime() - 2 * DAY * HOUR));
    expect((await openFleetState(pilot)).incoming).toMatchObject([{
      holdingKey: MINE, attackerName: "Pirates", isPirates: true, status: "travelling", size: "large",
      arrivesAt: due.toISOString(), battleAt: due.toISOString(),
    }]);
    expect((await openFleetState(other)).incoming).toEqual([]);
  });

  it("bring half the land's own strength when the garrison is small", async () => {
    const owner = await makePilot();
    await giveHolding(owner, MINE, { clerk: 1 });
    await piratesAt(8);
    setNow(at(9));
    const { reports } = await openFleetState(owner);
    expect(tonsOf(reports[0].attackerBefore)).toBe(150);
    expect(reports[0]).toMatchObject({ winner: "attacker", landTaken: true });
  });

  it("bring 80% of the garrison they find, reinforcements landing that hour included", async () => {
    const owner = await makePilot({ name: "Keeper" });
    await giveHolding(owner, MINE, { clerk: 100, bailiff: 20, inspector: 5 });
    await placeFleet(owner, MINE, { clerk: 100, bailiff: 20, inspector: 5 }, { purpose: "garrison", status: "travelling", arrivesAt: at(8) });
    await piratesAt(8);
    setNow(at(9));
    const { reports, holdings, incoming } = await openFleetState(owner);
    expect(reports).toMatchObject([{
      attackerName: "Pirates", defenderName: "Keeper", you: "defender", winner: "defender", landTaken: false,
      isPirateAttack: true, happenedAt: at(8).toISOString(),
    }]);
    expect(tonsOf(reports[0].attackerBefore)).toBe(pirateAttackTons(600, 300));
    expect(tonsOf(reports[0].defenderBefore)).toBe(600);
    expect(tonsOf(holdings[0].garrison!)).toBe(600 - tonsOf(reports[0].defenderLost));
    expect(holdings[0].nextPirateAttackAt).toBe(at(8 + 7 * DAY).toISOString());
    expect(incoming).toEqual([]);
  });

  it("take the land back at full strength when they win, and survivors fly home", async () => {
    for (;;) {
      await resetDb();
      setNow(NOON);
      const owner = await makePilot();
      await giveHolding(owner, MINE, { clerk: 1_000 });
      await piratesAt(8);
      setNow(at(8.5));
      const state = await openFleetState(owner);
      if (state.reports[0].winner === "defender") continue;
      expect(state.reports[0]).toMatchObject({ landTaken: true, isPirateAttack: true });
      expect(state.holdings[0]).toMatchObject({ owner: null, pirateTons: 300, garrisonSize: null, rivalFleets: null });
      expect(await holding()).toMatchObject({ ownerId: null, piratesAt: null, protectedUntil: null });
      const left = 1_000 - state.reports[0].defenderLost.clerk;
      expect(state.fleets).toMatchObject([{ status: "returning", tons: left, returnsAt: at(9).toISOString() }]);
      return;
    }
  });

  it("take an empty holding without a fight", async () => {
    const owner = await makePilot();
    await giveHolding(owner, MINE);
    await piratesAt(8);
    setNow(at(9));
    const { reports, holdings } = await openFleetState(owner);
    expect(reports).toMatchObject([{ winner: "attacker", landTaken: true, rounds: [], alloyRecovered: 0 }]);
    expect(tonsOf(reports[0].attackerBefore)).toBe(300);
    expect(holdings[0]).toMatchObject({ owner: null, oreReady: 0 });
  });

  it("are not held off by a smaller siege, which waits and may then leave", async () => {
    const [owner, rival, second] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, MIXED);
    await placeFleet(rival, MINE, { clerk: 479 }, siege(8));
    await placeFleet(second, MINE, { clerk: 100 }, siege(32));
    await piratesAt(8);
    setNow(at(9));
    expect((await openFleetState(rival)).fleets).toMatchObject([{ status: "sieging", canRecall: true, battleAt: at(32).toISOString() }]);
    expect(await battles()).toMatchObject([{ attackerId: null, happenedAt: at(8) }]);
    expect(await holding()).toMatchObject({ ownerId: owner.pilotId, piratesAt: at(8 + 7 * DAY) });
    expect(await prisma.fleet.findFirst({ where: { pilotId: second.pilotId } })).toMatchObject({ passedOver: 0 });
    setNow(at(33));
    await openFleetState(rival);
    expect(await battles()).toMatchObject([{ attackerId: null }, { attackerId: rival.pilotId, happenedAt: at(32) }]);
  });

  it("take an empty holding ahead of a smaller siege, which fights them the next day", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE);
    await prisma.holding.update({ where: { key: MINE }, data: { defenceHour: 20 } });
    await placeFleet(rival, MINE, { clerk: 200 }, siege(8));
    await piratesAt(8);
    setNow(at(33));
    await openFleetState(rival);
    expect(await battles()).toMatchObject([
      { attackerId: null, landTaken: true, happenedAt: at(8) }, { attackerId: rival.pilotId, defenderId: null, happenedAt: at(32) },
    ]);
  });

  it("wait a day when a siege of the same size or more is due at the same hour", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, MIXED);
    await placeFleet(rival, MINE, { clerk: 480 }, siege(8));
    await piratesAt(8);
    setNow(at(9));
    await openFleetState(rival);
    expect(await battles()).toMatchObject([{ attackerId: rival.pilotId, happenedAt: at(8) }]);
    expect(await holding()).toMatchObject({ ownerId: owner.pilotId, piratesAt: at(32) });
    setNow(at(33));
    await openFleetState(rival);
    expect(await battles()).toMatchObject([{ attackerId: rival.pilotId }, { attackerId: null, happenedAt: at(32) }]);
  });

  it("keep their clock when another player takes the land", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(rival, MINE, { inspector: 140 }, siege(8));
    await piratesAt(8);
    setNow(at(9));
    await openFleetState(rival);
    expect(await holding()).toMatchObject({ ownerId: rival.pilotId, piratesAt: at(8 + 3 * DAY) });
    expect(await battles()).toHaveLength(1);
  });

  it("meet friends who trade a place, or three, whatever they send and however late they look", async () => {
    for (const [everyDays, looksAt, tons, players] of [
      [6, 8.01, 100, 2], [1, 8.01, 100, 2], [1, 20, 100, 2], [1, 8.01, 300, 2], [1, 20, 300, 2], [1, 8.01, 3_000, 2],
      [1, 8.01, 300, 3], [1, 20, 3_000, 3], [6, 8.01, 3_000, 3],
    ]) {
      setNow(NOON);
      await resetDb();
      const friends = await Promise.all(times(players, () => makePilot({ ships: { clerk: tons } })));
      await giveHolding(friends[0], MINE);
      await piratesAt(8 + 6 * DAY);
      const swap = async (taker: Commander, day: number) => {
        setNow(at((day - 1) * DAY + looksAt));
        const { holdings, fleets } = await openFleetState(taker);
        if (holdings[0].owner === null || holdings[0].owner.isYou) return;
        for (const fleet of fleets) if (fleet.status === "garrison") await recall(taker, { fleetId: fleet.id });
        setNow(at((day - 1) * DAY + looksAt + 1));
        await launch(taker, { holdingKey: MINE, ships: ships({ clerk: tons }), requestKey: key() });
        setNow(at(day * DAY + looksAt));
        const garrison = (await openFleetState(taker)).fleets.find((fleet) => fleet.status === "garrison");
        if (garrison) await recall(taker, { fleetId: garrison.id });
      };
      const havePiratesCome = async () => (await battles()).some((battle) => battle.attackerId === null);
      for (let turn = 1; turn * everyDays <= 24 && !(await havePiratesCome()); turn += 1) await swap(friends[turn % players], turn * everyDays);
      setNow(at(25 * DAY));
      await openFleetState(friends[0]);
      const met = (await battles()).filter((battle) => battle.attackerId === null);
      expect(met.length).toBeGreaterThan(0);
      expect(met[0].happenedAt.getTime()).toBeLessThanOrEqual(at(8 + (everyDays === 1 ? 6 : 7) * DAY).getTime());
    }
  });

  it("go first once after a capture, whatever the siege, and then by size again", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, MIXED);
    await prisma.holding.update({ where: { key: MINE }, data: { capturedAt: at(-DAY) } });
    await placeFleet(rival, MINE, { clerk: 3_000 }, siege(8));
    await piratesAt(8);
    setNow(at(9));
    const [waiting] = (await openFleetState(rival)).fleets;
    expect(waiting).toMatchObject({ status: "sieging", battleAt: at(32).toISOString(), canRecall: true, waitedFor: "pirates" });
    expect(await holding()).toMatchObject({ ownerId: owner.pilotId, piratesAt: at(8 + 7 * DAY) });
    await recall(rival, { fleetId: waiting.id });

    const second = await makePilot();
    await placeFleet(second, MINE, { clerk: 480 }, siege(8 + 7 * DAY));
    setNow(at(9 + 7 * DAY));
    await openFleetState(second);
    expect(await battles()).toMatchObject([
      { attackerId: null, happenedAt: at(8) }, { attackerId: second.pilotId, happenedAt: at(8 + 7 * DAY) },
    ]);
  });

  it("never hit an honest conqueror under protection, and a second besieger learns who went first", async () => {
    const [owner, winner, second] = [await makePilot(), await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(winner, MINE, { inspector: 140 }, siege(8));
    await placeFleet(second, MINE, { inspector: 100 }, siege(8));
    await piratesAt(30);
    const end = 8 + 3 * DAY;
    setNow(new Date(at(end).getTime() - 1));
    const [waiting] = (await openFleetState(second)).fleets;
    expect(waiting).toMatchObject({ battleAt: at(end).toISOString(), canRecall: true, waitedFor: "fleet" });
    expect(await battles()).toMatchObject([{ attackerId: winner.pilotId }]);
    setNow(at(end));
    expect((await openFleetState(second)).fleets).toMatchObject([
      { id: waiting.id, battleAt: at(end + DAY).toISOString(), canRecall: true, waitedFor: "pirates" },
    ]);
    expect(await battles()).toMatchObject([{ attackerId: winner.pilotId }, { attackerId: null, happenedAt: at(end) }]);
  });

  it("leave other besiegers to fight the pirates at their set time", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE);
    await placeFleet(rival, MINE, { inspector: 140 }, siege(32));
    await piratesAt(8);
    setNow(at(33));
    await openFleetState(rival);
    expect(await battles()).toMatchObject([
      { attackerId: null, defenderId: owner.pilotId, landTaken: true, happenedAt: at(8) },
      { attackerId: rival.pilotId, defenderId: null, landTaken: true, happenedAt: at(32) },
    ]);
  });

  it("attack once however long nobody was there, and give a day of notice before the next", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, MIXED);
    await giveHolding(rival, "candle-dock", MIXED);
    await piratesAt(8);
    await prisma.holding.update({ where: { key: "candle-dock" }, data: { piratesAt: at(8) } });
    setNow(at(40 * DAY));
    await openFleetState(owner);
    await openFleetState(rival);
    expect(await battles()).toMatchObject([{ happenedAt: at(8) }, { happenedAt: at(8) }]);
    const next = at(41 * DAY + 8);
    expect(await holding()).toMatchObject({ piratesAt: next });
    expect((await openFleetState(owner)).incoming).toMatchObject([{ isPirates: true, battleAt: next.toISOString() }]);
  });

  it("do not attack land captured in the same long gap", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(rival, MINE, { inspector: 140 }, siege(8));
    await piratesAt(8 + DAY);
    setNow(at(30 * DAY));
    await openFleetState(owner);
    expect(await battles()).toHaveLength(1);
    expect((await holding()).piratesAt!.getTime()).toBeGreaterThanOrEqual(at(31 * DAY).getTime());
  });

  it("do not stop a garrison leaving or the land being given up, and forget land that is given up", async () => {
    const owner = await makePilot();
    await giveHolding(owner, MINE, MIXED);
    await piratesAt(30);
    const state = await openFleetState(owner);
    expect(state.fleets[0].canRecall).toBe(true);
    await recall(owner, { fleetId: state.fleets[0].id });
    await abandon(owner, { holdingKey: MINE });
    expect(await holding()).toMatchObject({ ownerId: null, piratesAt: null });
    setNow(at(31));
    await openFleetState(owner);
    expect(await battles()).toEqual([]);
  });

  it("follow the owner's new defence hour, but not once they are announced", async () => {
    const owner = await makePilot();
    await giveHolding(owner, MINE, MIXED);
    await piratesAt(8 + 6 * DAY);
    await setDefenceHour(owner, { holdingKey: MINE, hour: 14 });
    expect(await holding()).toMatchObject({ piratesAt: at(2 + 6 * DAY) });
    setNow(at(2 + 4 * DAY));
    await setDefenceHour(owner, { holdingKey: MINE, hour: 3 });
    expect(await holding()).toMatchObject({ piratesAt: at(2 + 6 * DAY) });
  });

  it("are forgotten when the owner deletes their account", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, MIXED);
    await piratesAt(8);
    await prisma.user.delete({ where: { id: owner.userId } });
    setNow(at(9));
    expect((await openFleetState(rival)).holdings[0]).toMatchObject({ owner: null, garrisonSize: null });
    expect(await battles()).toEqual([]);
  });

  it("must be settled before a command on that land, or by its owner", async () => {
    const owner = await makePilot({ ships: { clerk: 200 } });
    await giveHolding(owner, MINE);
    await piratesAt(8);
    const [stranger, now] = [await makePilot(), at(8)];
    const isOverdue = (who: Commander, target: string | null, aside: string[] = []) =>
      hasUnsettled(prisma, { pilotId: who.pilotId, target, aside, now });
    expect(await hasUnsettled(prisma, { pilotId: owner.pilotId, target: null, aside: [], now: at(7.9) })).toBe(false);
    expect(await isOverdue(owner, null)).toBe(true);
    expect(await isOverdue(owner, null, [MINE])).toBe(false);
    expect(await isOverdue(stranger, null)).toBe(false);
    expect(await isOverdue(stranger, MINE)).toBe(true);

    setNow(at(9));
    await smelt(owner, { ore: 5, requestKey: key() });
    expect(await battles()).toHaveLength(1);
    await expect(recall(owner, { fleetId: "none" })).rejects.toMatchObject({ status: 404 });
    await launch(owner, { holdingKey: MINE, ships: ships({ clerk: 200 }), requestKey: key() });
    expect(await prisma.fleet.findFirst({ where: { pilotId: owner.pilotId } })).toMatchObject({ purpose: "attack" });
  });

  it("show others a garrison's size and the number of rivals, never ships or names", async () => {
    const [owner, viewer, rival, second] = [
      await makePilot({ name: "Keeper" }), await makePilot(), await makePilot({ name: "Shadow" }), await makePilot({ name: "Umbra" }),
    ];
    await giveHolding(owner, MINE, { inspector: 137 });
    await giveHolding(owner, "candle-dock");
    await placeFleet(rival, MINE, { clerk: 417 }, siege(100));
    await placeFleet(second, MINE, { clerk: 418 }, { purpose: "attack", status: "travelling", arrivesAt: at(1) });
    await placeFleet(viewer, MINE, { clerk: 100 }, siege(100));
    const state = await openFleetState(viewer);
    expect(state.holdings.slice(0, 3)).toMatchObject([
      { garrison: null, garrisonSize: "large", rivalFleets: 2 },
      { garrison: null, garrisonSize: "none", rivalFleets: 0 },
      { owner: null, garrisonSize: null, rivalFleets: null },
    ]);
    expect(JSON.stringify(state)).not.toMatch(/Shadow|Umbra|\b(137|2740|417|418)\b/);
    expect((await openFleetState(owner)).holdings[0]).toMatchObject({ garrisonSize: "large", rivalFleets: 3 });
  });

  it("never count the owner's own reinforcements as rivals", async () => {
    const [owner, viewer] = [await makePilot(), await makePilot()];
    await giveHolding(owner, MINE, { clerk: 100 });
    await placeFleet(owner, MINE, { clerk: 100 }, { purpose: "garrison", status: "travelling", arrivesAt: at(1) });
    for (const who of [owner, viewer]) expect((await openFleetState(who)).holdings[0].rivalFleets).toBe(0);
    expect((await openFleetState(owner)).incoming).toEqual([]);
  });

  it("fight once when 50 requests settle them together with a siege", async () => {
    const [owner, rival, bystander] = [await makePilot(), await makePilot(), await makePilot()];
    for (const [i, holdingKey] of [MINE, "candle-dock"].entries()) {
      await giveHolding(owner, holdingKey, MIXED);
      await placeFleet(rival, holdingKey, { clerk: 480 + i }, siege(8));
      await prisma.holding.update({ where: { key: holdingKey }, data: { piratesAt: at(8) } });
    }
    setNow(at(40));
    const { errors } = await outcomes(times(50, (i) => openFleetState([owner, rival, bystander][i % 3])));
    expect(errors).toEqual([]);
    await openFleetState(owner);
    const fought = await battles();
    for (const holdingKey of [MINE, "candle-dock"]) {
      expect(fought.filter((battle) => battle.holdingKey === holdingKey)).toMatchObject([
        { attackerId: rival.pilotId, happenedAt: at(8) }, { attackerId: null, happenedAt: at(32) },
      ]);
    }
  });

  it("fight exactly once while the owner withdraws, reinforces and gives up the land", async () => {
    for (let round = 0; round < 12; round += 1) {
      setNow(NOON);
      await resetDb();
      const owner = await makePilot({ ships: { inspector: 20 } });
      const rival = await makePilot({ ships: { inspector: 20 } });
      await giveHolding(owner, MINE, MIXED);
      await piratesAt(8);
      const before = toCounts((await garrisonOf(owner))!.stacks);
      const { id } = (await garrisonOf(owner))!;
      setNow(at(8));
      const { errors } = await outcomes([
        ...times(4, () => openFleetState(rival)),
        recall(owner, { fleetId: id }),
        launch(owner, { holdingKey: MINE, ships: ships({ inspector: 20 }), requestKey: key() }),
        launch(rival, { holdingKey: MINE, ships: ships({ inspector: 20 }), requestKey: key() }),
        abandon(owner, { holdingKey: MINE }),
        ...times(4, () => openFleetState(owner)),
      ]);
      expect(errors.filter((error) => !(error instanceof EconomyError))).toEqual([]);
      const fought = await battles();
      expect(fought).toHaveLength(1);
      // The garrison was there at the hour, so a late order cannot pull it out of the fight.
      expect((fought[0].outcome as unknown as BattleOutcome).defenderBefore).toEqual(before);
      await expectLedgerBalances();
      await expectLandRules();
    }
  });
});
