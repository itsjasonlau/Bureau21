import { describe, expect, test } from "vitest";
import { arenaPicks, arenaPicksWhere, type ArenaPickRow } from "@/lib/arena-picks";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { findEquipment } from "@/lib/equipment-data";
import { pitEntryFee, pitOpponent, referenceGear } from "@/lib/fight-pit";
import { entryBlock, waitText } from "@/lib/npc-entry";
import { npcSide } from "@/lib/npc-look";
import { PRIMARIS_PLACES, STATION_PLACES, withLocks } from "@/lib/places";

const READY = { credits: 10_000, lifeForce: 50, motivation: 100, level: 10 };

describe("entryBlock", () => {
  test("lets a fit pilot with the exact fee in", () => {
    expect(entryBlock({ ...READY, credits: pitEntryFee(10), motivation: FIGHT_PIT_BALANCE.MOTIVATION_COST, lifeForce: FIGHT_PIT_BALANCE.MIN_LIFE_FORCE })).toBeNull();
  });
  test("says what is missing and how long it takes", () => {
    expect(entryBlock({ ...READY, motivation: FIGHT_PIT_BALANCE.MOTIVATION_COST - 2 })).toContain("about 30 min");
    expect(entryBlock({ ...READY, lifeForce: FIGHT_PIT_BALANCE.MIN_LIFE_FORCE - 1 })).toContain("about 2 min");
    expect(entryBlock({ ...READY, credits: 0 })).toContain("you carry 0");
  });
  test("writes long waits in hours", () => {
    expect([waitText(59), waitText(60), waitText(135)]).toEqual(["59 min", "1 h", "2 h 15 min"]);
  });
});

describe("computer pilots", () => {
  test.each([1, 5, 12, 24, 60])("a level %i pilot wears the gear it fights with", (level) => {
    const worn = referenceGear(level);
    const stats = pitOpponent(level).inventory.map((i) => i.bonusAmt).filter((n) => n > 0);
    expect(worn.map((i) => findEquipment(i.name)?.stat)).toEqual(stats);
    expect(npcSide("The Reaper", level).worn).toEqual(worn);
  });
});

describe("arenaPicks", () => {
  const now = new Date("2027-01-02T00:00:00Z");
  const row = (callsign: string, level: number, createdAt = "2026-01-01"): ArenaPickRow =>
    ({ id: `pilot-${callsign}`, userId: callsign, callsign, characterSlug: "base-red", level, inventory: [], createdAt: new Date(createdAt) });

  test("offers the closest levels first, four at most", () => {
    const rows = [row("far", 15), row("same", 10), row("b", 12), row("a", 8), row("near", 11)];
    expect(arenaPicks(rows, 10, now).map((m) => m.callsign)).toEqual(["same", "near", "a", "b"]);
  });
  test("leaves out new pilots nobody may attack", () => {
    expect(arenaPicks([row("new", 3, "2026-12-30"), row("old", 3)], 3, now).map((m) => m.callsign)).toEqual(["old"]);
  });
  test("never offers a grown pilot someone at level 5 or below, or itself", () => {
    expect(arenaPicksWhere({ userId: "me", level: 7 })).toMatchObject({ userId: { not: "me" }, level: { gte: 6, lte: 12 } });
    expect(arenaPicksWhere({ userId: "me", level: 3 }).level.gte).toBe(1);
  });
});

describe("places", () => {
  test("locks follow the account age", () => {
    const closed = (days: number) => withLocks(STATION_PLACES, days).flatMap((g) => g.places).filter((p) => p.closed).map((p) => p.name);
    expect(closed(0)).toEqual(expect.arrayContaining(["Bazaar", "Outer Ring", "Syndicate Row", "Fabrication"]));
    expect(closed(0)).not.toContain("Armory");
    expect(closed(400)).toEqual([]);
  });
  test("no place is listed twice", () => {
    const hrefs = [...STATION_PLACES, ...PRIMARIS_PLACES].flatMap((g) => g.places).map((p) => p.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
