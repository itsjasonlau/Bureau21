import { beforeEach, describe, expect, it, vi } from "vitest";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { simulateWinChance } from "@/lib/battle-engine";
import { GAME_CONSTANTS } from "@/lib/constants";
import { pitEntryFee, pitOpponent, pitPurse, referencePilot } from "@/lib/fight-pit";
import { INT32_MAX } from "@/lib/int32";
import type { Rng } from "@/lib/secure-random";

const DAY_MS = 86_400_000;

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  loadPilotForPlay: vi.fn(),
  pilotHasGodCard: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  recordContractProgress: vi.fn(),
  roll: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/pilot-sync", () => ({ loadPilotForPlay: mocks.loadPilotForPlay, syncVitals: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/secure-random", () => ({ secureRandom: mocks.roll }));
vi.mock("@/lib/daily-contracts-store", () => ({ recordContractProgress: mocks.recordContractProgress }));
vi.mock("@/lib/item-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/item-data")>()),
  pilotHasGodCard: mocks.pilotHasGodCard,
}));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  settleLevelProgression: vi.fn(async () => ({ level: 20, xp: 0 })),
}));

import { POST as battlePost } from "@/app/api/game/battle/route";
import { POST as pitPost } from "@/app/api/game/fight-pit/route";
import { POST as outerRingPost } from "@/app/api/game/outer-ring/route";
import { OUTER_RING_TARGETS, outerRingOpponent, outerRingPayout } from "@/lib/outer-ring";

function post(body: unknown): Request {
  return new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
}

function pilot(level: number, overrides: Record<string, unknown> = {}) {
  return {
    ...referencePilot(level, "Nova"),
    id: "pilot-1",
    credits: 10_000,
    motivation: 100,
    lastMotivationAt: new Date(),
    createdAt: new Date(Date.now() - 30 * DAY_MS),
    ...overrides,
  };
}

/** Applies the guarded write to the pilot, the way the database would. */
function acceptWrites(before: ReturnType<typeof pilot>) {
  mocks.guardedPilotUpdate.mockImplementation(async (_db, _userId, _guard, data) => ({
    ...before,
    credits: before.credits + data.credits.increment,
    lifeForce: before.lifeForce - data.lifeForce.decrement,
    motivation: data.motivation,
  }));
}

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `ring-${userSeq}`, role: "user", name: "Nova" });
  mocks.pilotHasGodCard.mockResolvedValue(false);
  mocks.roll.mockImplementation(mulberry32(userSeq));
});

describe("why Outer Ring fights failed", () => {
  it("the PvP route rejects a bot slug, because it needs a real player", async () => {
    const response = await battlePost(post({ botSlug: "voidborn-sentinel" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid request." });
  });
});

describe("POST /api/game/outer-ring", () => {
  it.each(OUTER_RING_TARGETS.map((t) => [t.slug, t] as const))("resolves a fight against %s", async (slug, target) => {
    const me = pilot(30);
    mocks.loadPilotForPlay.mockResolvedValue(me);
    acceptWrites(me);

    const response = await outerRingPost(post({ targetSlug: slug }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.opponent).toBe(target.name);
    expect(body.opponentLevel).toBe(30 + target.levelOffset);
    const payout = outerRingPayout(body.opponentLevel);
    expect(body.netCredits).toBe(body.won ? payout.purse : -pitEntryFee(30));
    expect(body.xpReward).toBe(body.won ? payout.winXp : payout.lossXp);
    expect(body.credits).toBe(10_000 + body.netCredits);
    expect(body.motivationLeft).toBe(100 - FIGHT_PIT_BALANCE.MOTIVATION_COST);
  });

  it("writes once, guarded on the state the fight was simulated with", async () => {
    const me = pilot(30);
    mocks.loadPilotForPlay.mockResolvedValue(me);
    mocks.guardedPilotUpdate.mockResolvedValue(null); // a parallel request won

    const response = await outerRingPost(post({ targetSlug: "void-titan" }));

    expect(response.status).toBe(409);
    expect(mocks.guardedPilotUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.guardedPilotUpdate.mock.calls[0][2]).toMatchObject({
      motivation: 100,
      lastMotivationAt: me.lastMotivationAt,
      lifeForce: me.lifeForce,
      credits: { gte: pitEntryFee(30) },
    });
  });

  it("never pays a pilot past the Int32 credit cap", async () => {
    const me = pilot(30, { credits: INT32_MAX - 5, strength: 5_000 });
    mocks.loadPilotForPlay.mockResolvedValue(me);
    acceptWrites(me);

    const body = await (await outerRingPost(post({ targetSlug: "voidborn-sentinel" }))).json();

    expect(body.won).toBe(true);
    expect(body.netCredits).toBe(5);
    expect(mocks.guardedPilotUpdate.mock.calls[0][2].credits.lte).toBe(INT32_MAX - 5);
  });

  it("refuses client-sent stats or rewards, and unknown targets", async () => {
    for (const body of [null, {}, { botSlug: "void-titan" }, { targetSlug: "nobody" }, { targetSlug: "void-titan", creditReward: 1e9 }]) {
      expect((await outerRingPost(post(body))).status).toBe(400);
    }
    expect(mocks.loadPilotForPlay).not.toHaveBeenCalled();
  });

  it.each([
    ["a young account", { createdAt: new Date(Date.now() - (GAME_CONSTANTS.UNLOCK_FULL_STATION_DAY - 1) * DAY_MS) }, 30, 403],
    ["a pilot below the target's level", {}, 21, 403],
    ["no motivation", { motivation: 0 }, 30, 400],
    ["low life force", { lifeForce: FIGHT_PIT_BALANCE.MIN_LIFE_FORCE - 1 }, 30, 400],
    ["too few credits", { credits: 0 }, 30, 400],
  ])("refuses %s without writing", async (_name, overrides, level, status) => {
    mocks.loadPilotForPlay.mockResolvedValue(pilot(level, overrides));
    expect((await outerRingPost(post({ targetSlug: "void-titan" }))).status).toBe(status);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("lets a God Card holder skip the level requirement", async () => {
    const me = pilot(10);
    mocks.loadPilotForPlay.mockResolvedValue(me);
    mocks.pilotHasGodCard.mockResolvedValue(true);
    acceptWrites(me);
    expect((await outerRingPost(post({ targetSlug: "void-titan" }))).status).toBe(200);
  });
});

describe("the Fight Pit still works through the shared fight code", () => {
  it("pays the pit purse, and only a pit win counts for the pit contract", async () => {
    const me = pilot(30, { strength: 5_000 });
    mocks.loadPilotForPlay.mockResolvedValue(me);
    acceptWrites(me);

    const body = await (await pitPost()).json();
    expect(body.won).toBe(true);
    expect(body.netCredits).toBe(pitPurse(body.opponentLevel));
    expect(body.xpReward).toBe(body.opponentLevel * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL);
    expect(body.creditsReward).toBe(pitEntryFee(30) + pitPurse(body.opponentLevel));
    expect(mocks.recordContractProgress).toHaveBeenCalledWith("pilot-1", "pit_win");

    mocks.recordContractProgress.mockClear();
    const ring = await (await outerRingPost(post({ targetSlug: "voidborn-sentinel" }))).json();
    expect(ring.won).toBe(true);
    expect(mocks.recordContractProgress).not.toHaveBeenCalled();
  });
});

describe("Outer Ring rewards never beat the Fight Pit", () => {
  it("pays less than the pit for an opponent of the same level", () => {
    for (let level = 1; level <= 100; level++) {
      const payout = outerRingPayout(level);
      expect(payout.purse).toBeLessThan(pitPurse(level));
      expect(payout.winXp).toBeLessThan(level * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL);
      expect(payout.lossXp).toBeLessThan(level * FIGHT_PIT_BALANCE.LOSS_XP_PER_LEVEL);
    }
  });

  it.each([15, 22, 30, 45])("earns less per fight on average at level %i, whichever target is picked", (level) => {
    const rng = mulberry32(level);
    const me = referencePilot(level);
    const average = (opponent: ReturnType<typeof pitOpponent>, purse: number, winXp: number, lossXp: number) => {
      const win = simulateWinChance(me, opponent, undefined, undefined, 1_500, rng).winPct / 100;
      return { credits: win * purse - (1 - win) * pitEntryFee(level), xp: win * winXp + (1 - win) * lossXp };
    };
    const pit = [-2, -1, 0, 1, 2].map((offset) => {
      const l = level + offset;
      return average(pitOpponent(l), pitPurse(l), l * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL, l * FIGHT_PIT_BALANCE.LOSS_XP_PER_LEVEL);
    });
    const pitCredits = pit.reduce((sum, r) => sum + r.credits, 0) / pit.length;
    const pitXp = pit.reduce((sum, r) => sum + r.xp, 0) / pit.length;

    for (const target of OUTER_RING_TARGETS) {
      const opponent = outerRingOpponent(target, level);
      const { purse, winXp, lossXp } = outerRingPayout(opponent.level);
      const ring = average(opponent, purse, winXp, lossXp);
      expect(ring.credits).toBeLessThan(pitCredits);
      expect(ring.xp).toBeLessThan(pitXp);
    }
  });
});
