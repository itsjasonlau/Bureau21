import { describe, expect, it } from "vitest";
import { resolveBattle } from "@/lib/fleet/battle";
import { BATTLE, RAIDS, SHIPS } from "@/lib/fleet/config";
import { pirateFleet, tonsOf } from "@/lib/fleet/rules";
import type { RaidTier, ShipCounts } from "@/lib/fleet/types";

/** Tonnage shares for clerk, bailiff, inspector. */
type Mix = readonly [number, number, number];

const THIRDS: Mix = [1 / 3, 1 / 3, 1 / 3];
const PURE: readonly Mix[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const STEPS = 5;
const ALL_MIXES: readonly Mix[] = Array.from({ length: STEPS + 1 }, (_, a) => a).flatMap((a) =>
  Array.from({ length: STEPS + 1 - a }, (_, b): Mix => [a / STEPS, b / STEPS, (STEPS - a - b) / STEPS]),
);

function fleetOf([, screen, lance]: Mix, tons: number): ShipCounts {
  const inspector = Math.floor((lance * tons) / SHIPS.inspector.tons + 1e-9);
  const bailiff = Math.floor((screen * tons) / SHIPS.bailiff.tons + 1e-9);
  return { inspector, bailiff, clerk: tons - inspector * SHIPS.inspector.tons - bailiff * SHIPS.bailiff.tons };
}

function winRate(fights: number, attacker: ShipCounts, defender: (n: number) => ShipCounts): number {
  const wins = Array.from({ length: fights }, (_, n) => resolveBattle({ attacker, defender: defender(n), seed: `sim${n}` }));
  return wins.filter((result) => result.winner === "attacker").length / fights;
}

const raidRate = (tier: RaidTier, tons: number, mix: Mix = THIRDS) =>
  winRate(500, fleetOf(mix, tons), (n) => pirateFleet(RAIDS[tier].tons, `raid${n}`));

describe("fleet balance", () => {
  it("always names a winner and never passes the loss cap", () => {
    for (let n = 0; n < 4000; n += 1) {
      const attacker = pirateFleet(1 + ((n * 7919) % 3000), `a${n}`);
      const defender = pirateFleet(1 + ((n * 104729) % 3000), `d${n}`);
      const result = resolveBattle({ attacker, defender, seed: `cap${n}` });
      expect(["attacker", "defender"]).toContain(result.winner);
      expect(tonsOf(result.attackerLost)).toBeLessThanOrEqual(BATTLE.BREAK_AT_LOSS * tonsOf(attacker) + 1e-9);
      expect(tonsOf(result.defenderLost)).toBeLessThanOrEqual(BATTLE.BREAK_AT_LOSS * tonsOf(defender) + 1e-9);
    }
  });

  it("splits even fights about 50/50 at any size", () => {
    for (const mix of [...PURE, THIRDS]) {
      for (const tons of [60, 3000]) {
        const rate = winRate(2000, fleetOf(mix, tons), () => fleetOf(mix, tons));
        expect(rate).toBeGreaterThan(0.46);
        expect(rate).toBeLessThan(0.54);
      }
    }
  });

  it("leaves no mix unbeatable: every uneven mix has one that clearly beats it", () => {
    for (const mix of ALL_MIXES) {
      const fleet = fleetOf(mix, 3000);
      const worst = Math.min(...ALL_MIXES.map((other) => winRate(20, fleet, () => fleetOf(other, 3000))));
      expect(worst, `mix ${mix}`).toBeLessThan(0.4);
    }
  });

  it("makes even thirds a fair fight against every mix, with at most a modest edge", () => {
    for (const other of ALL_MIXES) {
      const rate = winRate(300, fleetOf(THIRDS, 3000), () => fleetOf(other, 3000));
      expect(rate, `against ${other}`).toBeGreaterThan(0.42);
      expect(rate, `against ${other}`).toBeLessThan(0.65);
    }
  });

  it("gives no single mix an easy time against pirates of its own size", () => {
    for (const mix of [...PURE, THIRDS, [0.6, 0.4, 0] as const]) {
      for (const tier of Object.keys(RAIDS) as RaidTier[]) {
        const rate = raidRate(tier, RAIDS[tier].tons, mix);
        expect(rate, `mix ${mix} ${tier}`).toBeGreaterThan(0.35);
        expect(rate, `mix ${mix} ${tier}`).toBeLessThan(0.65);
      }
    }
  });

  it("makes each raid tier a step up for a new fleet", () => {
    expect(raidRate("picket", 100)).toBeGreaterThan(0.95);
    expect(raidRate("convoy", 100)).toBe(0);
    expect(raidRate("convoy", 400)).toBeGreaterThan(0.95);
    expect(raidRate("flotilla", 400)).toBe(0);
  });
});
