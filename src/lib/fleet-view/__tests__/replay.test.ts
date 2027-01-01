import { describe, expect, it } from "vitest";
import { resolveBattle } from "@/lib/fleet/battle";
import { pirateFleet } from "@/lib/fleet/rules";
import { SHIP_KEYS, type BattleReportView, type ShipCounts } from "@/lib/fleet/types";
import { buildReplay, drawnCount, drawnLosses, REPLAY_MS, REPLAY_TOTAL_MS, roundsOver, tonsAfter, type ReplaySide } from "@/lib/fleet-view/replay";
import { summarizeReport, type SideSummary } from "@/lib/fleet-view/report";

const ships = (clerk: number, bailiff: number, inspector: number): ShipCounts => ({ clerk, bailiff, inspector });

function fight(attacker: ShipCounts, defender: ShipCounts, seed: string, you: "attacker" | "defender" = "attacker") {
  const report: BattleReportView = {
    ...resolveBattle({ attacker, defender, seed }),
    id: seed, kind: "raid", place: "Pirate convoy", attackerName: "A", defenderName: "B", you,
    happenedAt: "2027-01-05T09:20:00Z", landTaken: false, alloyRecovered: 0, creditsGained: 0, oreGained: 0, seen: false,
  };
  const summary = summarizeReport(report);
  return { summary, script: buildReplay(summary) };
}

const BATTLES = [
  ...Array.from({ length: 30 }, (_, i) => fight(ships(120, 20, 8), pirateFleet(300, `x${i}`), `a${i}`)),
  ...Array.from({ length: 10 }, (_, i) => fight(ships(3_000, 0, 0), ships(0, 0, 150), `b${i}`, "defender")),
  ...Array.from({ length: 10 }, (_, i) => fight(ships(1, 0, 0), ships(0, 0, 1), `c${i}`)),
  ...Array.from({ length: 10 }, (_, i) => fight(ships(1, 1, 3), pirateFleet(60, `y${i}`), `d${i}`)),
];

describe("battle replay", () => {
  it("lasts about eight seconds", () => {
    expect(REPLAY_TOTAL_MS).toBe(8_000);
  });

  it("draws no wreck of a type that lost nothing, and keeps one flying unless all were lost", () => {
    for (const { summary, script } of BATTLES) {
      for (const side of ["you", "them"] as ReplaySide[]) {
        for (const key of SHIP_KEYS) {
          const drawn = script.ships.filter((ship) => ship.side === side && ship.ship === key);
          const wrecks = drawn.filter((ship) => ship.destroyedAt !== null).length;
          expect(drawn.length > 0).toBe(summary[side].before[key] > 0);
          expect(drawn.length).toBeLessThanOrEqual(summary[side].before[key]);
          if (summary[side].lost[key] === 0) expect(wrecks).toBe(0);
          if (summary[side].lost[key] < summary[side].before[key]) expect(wrecks).toBeLessThan(drawn.length);
        }
      }
    }
  });

  it("never shows a side's wrecks ahead of its recorded losses", () => {
    for (const { summary, script } of BATTLES) {
      for (const side of ["you", "them"] as ReplaySide[]) {
        const wrecks = script.ships.filter((ship) => ship.side === side && ship.destroyedAt !== null);
        script.roundEndsAt.forEach((end, i) => {
          const shown = wrecks.filter((ship) => ship.destroyedAt! < end).length;
          const own: SideSummary = summary[side];
          const lostShare = own.tonsLost === 0 ? 0 : (own.tonsBefore - own.rounds[i]) / own.tonsLost;
          expect(shown).toBeLessThanOrEqual(lostShare * wrecks.length + 1e-6);
        });
      }
    }
  });

  it("has every wreck done before the last round counts", () => {
    for (const { script } of BATTLES) {
      for (const ship of script.ships) {
        if (ship.destroyedAt !== null) expect(ship.destroyedAt).toBeLessThan(REPLAY_MS.intro + REPLAY_MS.rounds);
      }
    }
  });

  it("only lets flying ships shoot, and only at the other side", () => {
    for (const { script } of BATTLES) {
      expect(script.shots.length).toBeGreaterThan(0);
      for (const shot of script.shots) {
        expect(shot.from.side).not.toBe(shot.to.side);
        if (shot.from.destroyedAt !== null) expect(shot.from.destroyedAt).toBeGreaterThan(shot.at);
        if (shot.to.destroyedAt !== null) expect(shot.to.destroyedAt).toBeGreaterThan(shot.at);
      }
    }
  });

  it("keeps every ship on its own half of the field", () => {
    for (const { script } of BATTLES) {
      for (const ship of script.ships) {
        expect(ship.across).toBeGreaterThan(4);
        expect(ship.across).toBeLessThan(96);
        expect(ship.side === "you" ? ship.depth : 100 - ship.depth).toBeLessThan(45);
        expect(ship.side === "you" ? ship.depth : 100 - ship.depth).toBeGreaterThan(0);
      }
    }
  });

  it("shows the recorded tonnage and nothing in between", () => {
    const { summary, script } = BATTLES[0];
    expect(tonsAfter(summary.you, 0)).toBe(summary.you.tonsBefore);
    expect(tonsAfter(summary.you, roundsOver(script, REPLAY_TOTAL_MS))).toBe(summary.you.tonsBefore - summary.you.tonsLost);
    expect(roundsOver(script, script.roundEndsAt[0] - 1)).toBe(0);
    expect(roundsOver(script, script.roundEndsAt[0])).toBe(1);
  });

  it("says when drawn ships stand for more than one", () => {
    expect(fight(ships(1, 1, 3), ships(2, 1, 2), "small").script.drawsEveryShip).toBe(true);
    expect(fight(ships(900, 0, 0), ships(0, 20, 0), "big").script.drawsEveryShip).toBe(false);
  });

  it("gives the larger fleet at least as many drawn ships", () => {
    expect(drawnCount("clerk", 100, 2_000)).toBeLessThan(drawnCount("clerk", 2_000, 100));
    expect(drawnCount("inspector", 1, 150)).toBe(1);
    expect(drawnCount("bailiff", 0, 10)).toBe(0);
    expect(drawnLosses(4, 4, 4)).toBe(4);
    expect(drawnLosses(4, 100, 1)).toBe(0);
  });
});
