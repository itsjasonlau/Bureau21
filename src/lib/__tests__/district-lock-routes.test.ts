import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GAME_CONSTANTS } from "@/lib/constants";

const DAY_MS = 86_400_000;

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  pilotHasGodCard: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  syndicateLimitResponse: vi.fn(),
  syndicateMemberFindUnique: vi.fn(),
  syndicateFindUnique: vi.fn(),
  syndicateMemberCreate: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/item-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/item-data")>()),
  pilotHasGodCard: mocks.pilotHasGodCard,
}));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
}));
vi.mock("@/lib/syndicate-limits", () => ({
  syndicateLimitResponse: mocks.syndicateLimitResponse,
  recordSyndicateAction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    syndicateMember: { findUnique: mocks.syndicateMemberFindUnique, create: mocks.syndicateMemberCreate },
    syndicate: { findUnique: mocks.syndicateFindUnique },
  },
}));

import { POST as joinSyndicatePost } from "@/app/api/game/syndicate/join/route";

function post(body: unknown): Request {
  return new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function pilotAged(days: number) {
  return { id: "pilot-1", level: 20, credits: 10_000, createdAt: new Date(Date.now() - days * DAY_MS - 60_000) };
}

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `user-${userSeq}`, role: "user", name: "Nova" });
  mocks.pilotHasGodCard.mockResolvedValue(false);
  mocks.syndicateLimitResponse.mockResolvedValue(null);
});

describe("district locks are enforced by the API routes", () => {
  it("syndicate join refuses a pilot younger than Syndicate Row's unlock day", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue(pilotAged(GAME_CONSTANTS.UNLOCK_SYNDICATE_ROW_DAY - 1));

    const response = await joinSyndicatePost(post({ tag: "NOVA" }));

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.code).toBe("district_locked");
    expect(body.error).toContain("Unlocks in 1 day");
    expect(mocks.syndicateFindUnique).not.toHaveBeenCalled();
  });

  it("syndicate join reaches the tag lookup once the district is open", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue(pilotAged(GAME_CONSTANTS.UNLOCK_SYNDICATE_ROW_DAY));
    mocks.syndicateMemberFindUnique.mockResolvedValue(null);
    mocks.syndicateFindUnique.mockResolvedValue(null);

    const response = await joinSyndicatePost(post({ tag: "NOVA" }));

    expect(response.status).toBe(404);
    expect(mocks.syndicateFindUnique).toHaveBeenCalledTimes(1);
  });

  it("syndicate join answers 404 when the syndicate disbands mid-request", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue(pilotAged(30));
    mocks.syndicateFindUnique.mockResolvedValue({ id: "s1" });
    mocks.syndicateMemberCreate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Foreign key constraint failed", { code: "P2003", clientVersion: "6" })
    );
    expect((await joinSyndicatePost(post({ tag: "NOVA" }))).status).toBe(404);
  });
});
