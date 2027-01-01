import { hasTestDb } from "./db-env";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { SEASON } from "@/lib/fleet/config";
import type { Commander } from "@/lib/fleet/server/command";
import { readStandings, standingsFor } from "@/lib/fleet/server/standings";
import { openFleetState } from "@/lib/fleet/server/state";
import { tonsOf } from "@/lib/fleet/rules";
import { hktDayNumber } from "@/lib/hkt";
import { prisma } from "@/lib/prisma";
import { HOUR, NOON, giveHolding, makePilot, placeFleet, resetDb, setNow, times } from "./db-kit";

const at = (hours: number) => new Date(NOON.getTime() + hours * HOUR);
const view = async (who: Commander, now = NOON) => standingsFor(await readStandings(now), who.pilotId).boards;

interface Fight {
  by: Commander | null; on: Commander | null; hours?: number; brought?: number; lost?: [number, number]; winner?: string; kind?: string;
}
const fight = ({ by, on, hours = 0, brought = 500, lost = [0, 0], winner = "attacker", kind = "invasion" }: Fight) =>
  prisma.fleetBattle.create({
    data: {
      kind, place: "x", attackerId: by?.pilotId ?? null, attackerName: "a", defenderId: on?.pilotId ?? null, defenderName: "d",
      winner, happenedAt: at(hours), hktDay: hktDayNumber(at(hours)), seed: "s", engineVersion: 1, outcome: {},
      attackerTons: brought, attackerTonsLost: lost[0], defenderTonsLost: lost[1],
    },
  });

describe.skipIf(!hasTestDb)("season standings (real Postgres)", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    setNow(NOON);
    await resetDb();
  });
  afterAll(() => prisma.$disconnect());

  it("count days of land, two places twice, from the start of the season", async () => {
    const [one, two] = [await makePilot({ name: "One" }), await makePilot()];
    const tenure = (who: Commander, holdingKey: string, startsAt: Date, endsAt: Date | null) =>
      prisma.landTenure.create({ data: { holdingKey, pilotId: who.pilotId, startsAt, endsAt } });
    await tenure(one, "a", at(-72), at(-36));
    await tenure(one, "b", at(-48), null);
    await tenure(two, "c", new Date(SEASON.STARTS_AT.getTime() - 500 * HOUR), new Date(SEASON.STARTS_AT.getTime() + 24 * HOUR));
    await tenure(two, "d", new Date(SEASON.STARTS_AT.getTime() - 900 * HOUR), SEASON.STARTS_AT);
    const { landDays } = await view(one);
    expect(landDays.top).toMatchObject([{ place: 1, callsign: "One", value: 3.5, isYou: true }, { place: 2, value: 1, isYou: false }]);
    expect((await view(two)).landDays.you).toEqual({ place: 2, value: 1 });
  });

  it("count each opponent once a Hong Kong day, for the biggest loss, and only from 500 tons", async () => {
    const [ada, brin, cole] = [await makePilot(), await makePilot(), await makePilot()];
    await fight({ by: ada, on: brin, lost: [50, 200] });
    await fight({ by: ada, on: brin, hours: 1, lost: [40, 300] });
    await fight({ by: brin, on: ada, hours: 2, lost: [250, 10] });
    await fight({ by: ada, on: cole, lost: [0, 70] });
    await fight({ by: ada, on: cole, hours: 1, brought: 499, lost: [0, 900] });
    // 23:59 and midnight in Hong Kong are two days.
    await fight({ by: ada, on: brin, hours: 11.99, lost: [0, 5] });
    await fight({ by: ada, on: brin, hours: 12, lost: [0, 7] });
    await fight({ by: ada, on: null, lost: [0, 400] });
    await fight({ by: null, on: ada, lost: [400, 0] });
    await fight({ by: ada, on: null, kind: "raid", lost: [0, 400] });
    await prisma.fleetBattle.create({
      data: { ...(await fight({ by: ada, on: brin, lost: [0, 9_000] })), id: "old", outcome: {}, happenedAt: new Date(SEASON.STARTS_AT.getTime() - 1) },
    });
    await prisma.fleetBattle.deleteMany({ where: { defenderTonsLost: 9_000, id: { not: "old" } } });
    expect((await view(ada, at(20))).tonsDestroyed.you).toEqual({ place: 1, value: 300 + 70 + 7 });
    expect((await view(brin, at(20))).tonsDestroyed.you).toEqual({ place: 2, value: 50 });
    expect((await view(cole, at(20))).tonsDestroyed.you).toEqual({ place: null, value: 0 });
  });

  it("count defences won against pilots and pirates, once per attacker a day", async () => {
    const [ada, brin] = [await makePilot(), await makePilot()];
    const won = { on: ada, winner: "defender" };
    await fight({ by: brin, ...won });
    await fight({ by: brin, ...won, hours: 1 });
    await fight({ by: brin, ...won, hours: 24 });
    await fight({ by: null, ...won });
    await fight({ by: null, ...won, hours: 1 });
    await fight({ by: null, ...won, hours: 48, brought: 499 });
    await fight({ by: brin, on: ada, hours: 72 });
    await fight({ by: ada, on: null, winner: "defender" });
    expect((await view(ada)).defencesWon.you).toEqual({ place: 1, value: 3 });
  });

  it("share a place between equals, stop at 20, and leave out suspended and deleted pilots", async () => {
    const pilots = await Promise.all(times(24, () => makePilot()));
    const foe = await makePilot();
    for (const [i, pilot] of pilots.entries()) await fight({ by: pilot, on: foe, lost: [0, 100 - Math.floor(i / 2)] });
    await prisma.user.update({ where: { id: pilots[0].userId }, data: { suspended: true } });
    await prisma.user.delete({ where: { id: pilots[2].userId } });
    const { top, you } = (await view(pilots[23])).tonsDestroyed;
    expect(top).toHaveLength(SEASON.TOP);
    expect(top.slice(0, 4).map((row) => [row.place, row.value])).toEqual([[1, 100], [2, 99], [3, 98], [3, 98]]);
    expect(you).toEqual({ place: 21, value: 89 });
  });

  it("use what real battles record", async () => {
    const [owner, rival] = [await makePilot(), await makePilot()];
    await giveHolding(owner, "tithe-mine", { clerk: 1_000, bailiff: 200, inspector: 50 });
    await placeFleet(rival, "tithe-mine", { clerk: 600 }, { purpose: "attack", status: "sieging", battleAt: at(8) });
    setNow(at(9));
    const [report] = (await openFleetState(owner)).reports;
    expect(report.winner).toBe("defender");
    const mine = await view(owner, at(9));
    expect(mine.defencesWon.you.value).toBe(1);
    expect(mine.tonsDestroyed.you.value).toBe(tonsOf(report.attackerLost));
    expect((await view(rival, at(9))).tonsDestroyed.you.value).toBe(tonsOf(report.defenderLost));
  });
});
