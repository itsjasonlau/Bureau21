import { describe, expect, it } from "vitest";
import { resolveBattle, salvage } from "@/lib/fleet/battle";
import { BATTLE } from "@/lib/fleet/config";
import { subtractShips, tonsOf } from "@/lib/fleet/rules";
import type { BattleOutcome, ShipCounts } from "@/lib/fleet/types";

const ships = (clerk = 0, bailiff = 0, inspector = 0): ShipCounts => ({ clerk, bailiff, inspector });
const FLEETS = [ships(1), ships(0, 1), ships(0, 0, 1), ships(0, 0, 2), ships(7, 3, 2), ships(1000, 200, 50), ships(3000), ships(0, 0, 150)];

const outcome = (over: Partial<BattleOutcome>): BattleOutcome => ({
  winner: "attacker",
  attackerBefore: ships(1000),
  defenderBefore: ships(1000),
  attackerLost: ships(),
  defenderLost: ships(),
  rounds: [],
  ...over,
});

describe("resolveBattle", () => {
  it("gives the same answer for the same input and varies with the seed", () => {
    const input = { attacker: ships(1000, 200, 50), defender: ships(1000, 200, 50), seed: "a" };
    expect(resolveBattle(input)).toEqual(resolveBattle(input));
    expect(resolveBattle(input)).not.toEqual(resolveBattle({ ...input, seed: "b" }));
  });

  it("keeps a pinned result, so a stored seed always replays", () => {
    const result = resolveBattle({ attacker: ships(400, 80, 20), defender: ships(300, 60, 25), seed: "pinned" });
    expect(result).toMatchObject({
      winner: "attacker",
      attackerLost: ships(97, 22, 5),
      defenderLost: ships(105, 21, 8),
    });
  });

  it("does not change its input", () => {
    const attacker = Object.freeze(ships(100, 20, 5));
    const defender = Object.freeze(ships(50, 10, 5));
    resolveBattle({ attacker, defender, seed: "x" });
    expect(attacker).toEqual(ships(100, 20, 5));
  });

  it("keeps losses whole, capped and in step with the rounds for every size", () => {
    for (const attacker of FLEETS) {
      for (const defender of FLEETS) {
        for (let n = 0; n < 20; n += 1) {
          const result = resolveBattle({ attacker, defender, seed: `s${n}` });
          expect(["attacker", "defender"]).toContain(result.winner);
          for (const [before, lost, last] of [
            [attacker, result.attackerLost, result.rounds.at(-1)!.attackerTons],
            [defender, result.defenderLost, result.rounds.at(-1)!.defenderTons],
          ] as const) {
            expect(Object.values(lost).every((count) => Number.isInteger(count) && count >= 0)).toBe(true);
            const left = subtractShips(before, lost);
            expect(left).not.toBeNull();
            expect(tonsOf(left!)).toBe(last);
            expect(tonsOf(lost)).toBeLessThanOrEqual(BATTLE.BREAK_AT_LOSS * tonsOf(before) + 1e-9);
          }
          expect(result.rounds.length).toBeLessThanOrEqual(BATTLE.MAX_ROUNDS);
          result.rounds.slice(1).forEach((round, i) => {
            expect(round.attackerTons).toBeLessThanOrEqual(result.rounds[i].attackerTons);
            expect(round.defenderTons).toBeLessThanOrEqual(result.rounds[i].defenderTons);
          });
        }
      }
    }
  });

  it("lets a side whose every ship outweighs the cap lose without losing a ship", () => {
    const result = resolveBattle({ attacker: ships(0, 0, 2), defender: ships(3000), seed: "tiny" });
    expect(result).toMatchObject({ winner: "defender", attackerLost: ships() });
  });

  it("settles empty sides without a fight", () => {
    const won = resolveBattle({ attacker: ships(10), defender: ships(), seed: "x" });
    expect(won).toMatchObject({ winner: "attacker", attackerLost: ships(), defenderLost: ships(), rounds: [] });
    expect(resolveBattle({ attacker: ships(), defender: ships(10), seed: "x" }).winner).toBe("defender");
    expect(resolveBattle({ attacker: ships(), defender: ships(), seed: "x" }).winner).toBe("defender");
  });
});

describe("salvage", () => {
  it("returns 15% of own losses, plus 10% of everything to the winner", () => {
    const lost = { attackerLost: ships(200), defenderLost: ships(0, 0, 20) };
    expect(salvage(outcome(lost))).toEqual({ attackerAlloy: 9, defenderAlloy: 6 });
    expect(salvage(outcome({ ...lost, winner: "defender" }))).toEqual({ attackerAlloy: 3, defenderAlloy: 12 });
  });

  it("rounds down, and is exact on whole amounts", () => {
    expect(salvage(outcome({ winner: "defender", attackerLost: ships(66) })).attackerAlloy).toBe(0);
    expect(salvage(outcome({ winner: "defender", attackerLost: ships(199) })).attackerAlloy).toBe(2);
    for (let alloy = 1; alloy <= 50; alloy += 1) {
      const result = salvage(outcome({ attackerLost: ships(alloy * 40), defenderLost: ships() }));
      expect(result.attackerAlloy).toBe(alloy);
    }
  });

  it("gives nothing when nothing was destroyed", () => {
    expect(salvage(outcome({}))).toEqual({ attackerAlloy: 0, defenderAlloy: 0 });
  });
});
