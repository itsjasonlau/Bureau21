import { beforeEach, describe, expect, it, vi } from "vitest";
import { starterGearItems } from "@/lib/starter-gear";

const REAL_NAME = "Jamie Realname";

const mocks = vi.hoisted(() => {
  process.env.GOOGLE_CLIENT_ID = "test-id";
  process.env.GOOGLE_CLIENT_SECRET = "test-secret";
  return {
    findPilot: vi.fn(),
    findTakenPilot: vi.fn(),
    createPilot: vi.fn(),
    findUser: vi.fn(),
    findTakenUser: vi.fn(),
    updateUser: vi.fn(),
  };
});

vi.mock("@/lib/email-verification-server", () => ({ markEmailVerified: vi.fn() }));
vi.mock("@/lib/prisma", () => {
  const prisma = {
    pilotState: { findUnique: mocks.findPilot, findFirst: mocks.findTakenPilot, create: mocks.createPilot },
    user: { findUnique: mocks.findUser, findFirst: mocks.findTakenUser, update: mocks.updateUser },
    $queryRaw: vi.fn(async () => []),
    $transaction: (run: (tx: unknown) => unknown) => run(prisma),
  };
  return { prisma };
});

import { authOptions } from "@/auth";
import { CALLSIGN_PATTERN } from "@/lib/callsign";
import { getOrCreatePilotState } from "@/lib/game-state";

const PLACEHOLDER = /^Pilot-\d{6}$/;

async function signUpWithGoogle() {
  await authOptions.events?.createUser?.({ user: { id: "u1", name: REAL_NAME, email: "jamie@example.com" } });
  return mocks.createPilot.mock.calls[0][0].data;
}

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.findPilot.mockResolvedValue(null);
  mocks.findTakenPilot.mockResolvedValue(null);
  mocks.findTakenUser.mockResolvedValue(null);
  mocks.findUser.mockResolvedValue({ hashedPassword: null });
  mocks.createPilot.mockResolvedValue({ id: "p1" });
});

describe("Google sign-up", () => {
  it("never stores the Google name on the account", async () => {
    const google = authOptions.providers.find((provider) => provider.id === "google");
    const options = google?.options as { profile: (profile: object, tokens: object) => Promise<{ name: unknown }> };
    const user = await options.profile({ sub: "g1", name: REAL_NAME, email: "jamie@example.com", picture: "" }, {});
    expect(user).toMatchObject({ id: "g1", name: null, email: "jamie@example.com" });
  });

  it("gives the pilot and the account the same neutral name", async () => {
    const pilot = await signUpWithGoogle();
    expect(pilot.callsign).toMatch(PLACEHOLDER);
    expect(pilot.callsign).toMatch(CALLSIGN_PATTERN);
    expect(mocks.updateUser).toHaveBeenCalledWith({ where: { id: "u1" }, data: { name: pilot.callsign } });
  });

  it("picks another neutral name when one is taken", async () => {
    mocks.findTakenPilot.mockResolvedValueOnce({ id: "other" });
    const pilot = await signUpWithGoogle();
    expect(pilot.callsign).toMatch(PLACEHOLDER);
    expect(mocks.findTakenPilot).toHaveBeenCalledTimes(2);
  });

  it("starts the pilot unfinished, geared up, with both cooldowns ready", async () => {
    expect(await signUpWithGoogle()).toMatchObject({
      userId: "u1",
      appearanceNeedsSetup: true,
      lastDockAt: new Date(0),
      lastFabAt: new Date(0),
      inventory: { create: starterGearItems() },
    });
  });

  it("stays neutral when the pilot is created later, on the first game request", async () => {
    mocks.findPilot.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "p1" });
    await getOrCreatePilotState("u1", REAL_NAME);
    expect(mocks.createPilot.mock.calls[0][0].data.callsign).toMatch(PLACEHOLDER);
  });
});
