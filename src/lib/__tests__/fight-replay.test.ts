import { describe, expect, it } from "vitest";
import { resolvePvpBattle, simulateWinChance, type PvpPilotInput } from "@/lib/battle-engine";
import { referencePilot } from "@/lib/fight-pit";
import { beatMs, condense, lifeAfter, replayOf } from "@/lib/fight/replay";
import { fightHologram, hologramOf, simulatorPay } from "@/lib/simulator-fight";

/** A repeatable stream of numbers between 0 and 1. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const fight = (you: PvpPilotInput, rival: PvpPilotInput, seed = 7) => resolvePvpBattle(you, rival, undefined, undefined, seeded(seed));

describe("replayOf", () => {
  it("knows who struck even when both pilots share a name", () => {
    const outcome = fight(referencePilot(10, "Same"), referencePilot(10, "Same"));
    const replay = replayOf(outcome);

    expect(new Set(replay.blows.map((b) => b.by))).toEqual(new Set(["you", "rival"]));
    expect(replay.blows).toHaveLength(outcome.totalRounds);
  });

  it("ends with the beaten pilot on the life the engine gave them", () => {
    for (let seed = 1; seed < 40; seed++) {
      const replay = replayOf(fight(referencePilot(12), referencePilot(12), seed));
      const end = lifeAfter(replay, replay.blows.length);
      const beaten = replay.winner === "you" ? end.rival : end.you;

      expect(Math.min(end.you, end.rival)).toBeGreaterThanOrEqual(0);
      expect(beaten).toBeLessThanOrEqual(replay.winner === "you" ? end.you : end.rival);
    }
  });

  it("starts both life bars where the fight started", () => {
    const replay = replayOf(fight({ ...referencePilot(10), lifeForce: 20 }, referencePilot(10)));

    expect(lifeAfter(replay, 0)).toEqual({ you: 20, rival: 50 });
    expect(replay.you.max).toBe(50);
  });
});

describe("beatMs", () => {
  it("keeps every fight that is shown near four seconds", () => {
    for (const blows of [1, 8, 12, 16, 18]) expect(blows * beatMs(blows)).toBeLessThanOrEqual(4400);
    expect(beatMs(0)).toBeGreaterThan(0);
  });
});

describe("condense", () => {
  it("shortens long fights without changing how they end or who lands the last blow", () => {
    for (let seed = 1; seed < 60; seed++) {
      const tough = { ...referencePilot(20), strength: 60, atkSplit: 30 };
      const replay = replayOf(fight(tough, { ...tough, speed: tough.speed + (seed % 3) - 1 }, seed));
      const shown = condense(replay.blows);

      expect(shown.length).toBeLessThanOrEqual(18);
      expect(lifeAfter(replay, shown.length, shown)).toEqual(lifeAfter(replay, replay.blows.length));
      expect(shown.reduce((sum, b) => sum + b.damage, 0)).toBe(replay.blows.reduce((sum, b) => sum + b.damage, 0));
      if (Math.min(...Object.values(lifeAfter(replay, replay.blows.length))) === 0) expect(shown.at(-1)?.by).toBe(replay.blows.at(-1)?.by);
    }
  });
});

describe("simulator hologram", () => {
  const winShare = (level: number) => {
    const rng = seeded(level);
    const wins = Array.from({ length: 600 }, () => fightHologram(referencePilot(level), rng)).filter((o) => o.winner === "attacker");
    return wins.length / 600;
  };

  it("is beaten most of the time, but not always, at any level", () => {
    for (const level of [1, 2, 5, 12, 30]) {
      expect(winShare(level), `level ${level}`).toBeGreaterThan(0.75);
      expect(winShare(level), `level ${level}`).toBeLessThan(1);
    }
  });

  it("lets an injured pilot practise at full health", () => {
    const outcome = fightHologram({ ...referencePilot(10), lifeForce: 1 }, seeded(3));

    expect(outcome.attackerLf.start).toBe(50);
    expect(hologramOf(referencePilot(10)).lifeForce).toBe(50);
  });

  it("pays half for a loss", () => {
    expect(simulatorPay(10, true)).toEqual({ credits: 300, xp: 60 });
    expect(simulatorPay(10, false)).toEqual({ credits: 150, xp: 30 });
  });
});

describe("odds shown before a pit fight", () => {
  it("count the injuries the pilot walks in with", () => {
    const hurt = { ...referencePilot(20), lifeForce: 10 };
    const odds = (health: "full" | "now") => simulateWinChance(hurt, referencePilot(19), undefined, undefined, 300, seeded(5), health).winPct;

    expect(odds("full")).toBeGreaterThan(50);
    expect(odds("now")).toBeLessThan(15);
  });
});
