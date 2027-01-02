import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  settleLevelProgression: vi.fn(),
  roll: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/economy", () => ({
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  settleLevelProgression: mocks.settleLevelProgression,
}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/secure-random", () => ({ secureRandom: () => mocks.roll() }));

import { referencePilot } from "@/lib/fight-pit";
import { GET, POST } from "@/app/api/game/battle/simulator/route";

const PILOT = { ...referencePilot(10, "Nova"), level: 10, xp: 900, credits: 1_000, simTrainsToday: 0, lastSimTrainAt: null };

function train(type: string): Promise<Response> {
  return POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ type }) }));
}

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `sim-${userSeq}`, name: "Nova" });
  mocks.getOrCreatePilotState.mockResolvedValue(PILOT);
  mocks.roll.mockReturnValue(0.5); // no dodges or crits: the stronger pilot wins
});

describe("combat simulator rewards", () => {
  it("refuses the retired level gamble without writing anything", async () => {
    const response = await train("level");

    expect(response.status).toBe(400);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("still pays 30 credits per level", async () => {
    mocks.guardedPilotUpdate.mockResolvedValue({ ...PILOT, credits: 1_300 });

    const response = await train("credits");

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ creditsGain: 300, xpGain: 0, credits: 1_300, trainsRemaining: 14 });
    expect(mocks.guardedPilotUpdate.mock.calls[0][3]).toMatchObject({
      credits: { increment: 300 },
      xp: { increment: 0 },
      simTrainsToday: 1,
    });
  });

  it("still pays 6 XP per level and settles level progression", async () => {
    mocks.guardedPilotUpdate.mockResolvedValue({ ...PILOT, xp: 960 });
    mocks.settleLevelProgression.mockResolvedValue({ level: 10, xp: 960 });

    const response = await train("xp");

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ creditsGain: 0, xpGain: 60, level: 10, xp: 960 });
    expect(mocks.guardedPilotUpdate.mock.calls[0][3]).toMatchObject({ credits: { increment: 0 }, xp: { increment: 60 } });
    expect(mocks.settleLevelProgression).toHaveBeenCalledTimes(1);
  });

  it("shows the fight and never costs Life Force", async () => {
    mocks.guardedPilotUpdate.mockResolvedValue(PILOT);

    const body = await (await train("credits")).json();

    expect(body.isWon).toBe(true);
    expect(body.replay.blows.length).toBeGreaterThan(1);
    expect(mocks.guardedPilotUpdate.mock.calls[0][3]).not.toHaveProperty("lifeForce");
  });

  it("pays half when the hologram wins", async () => {
    mocks.guardedPilotUpdate.mockResolvedValue(PILOT);
    // With no strength on either side the fight is a draw, which the defender wins.
    mocks.getOrCreatePilotState.mockResolvedValue({ ...PILOT, strength: 0, inventory: [] });

    const body = await (await train("credits")).json();

    expect(body).toMatchObject({ isWon: false, creditsGain: 150 });
  });

  it("no longer advertises level odds", async () => {
    const body = await (await GET()).json();

    expect(body).toMatchObject({ creditReward: 300, xpReward: 60 });
    expect(body).not.toHaveProperty("levelChance");
    expect(body).not.toHaveProperty("levelGambleMinXp");
  });
});
