import { beforeEach, describe, expect, it, vi } from "vitest";
import { starterGearItems } from "@/lib/starter-gear";

const mocks = vi.hoisted(() => ({ userCreate: vi.fn(), findFirst: vi.fn() }));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));
vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async () => "hash") } }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/wallet", () => ({ generateWalletAddress: vi.fn(async () => "0xabc") }));
vi.mock("@/lib/email-verification-server", () => ({ issueEmailVerification: vi.fn() }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  durableRateLimit: vi.fn(async () => ({ limited: false, retryAfterMs: 0 })),
}));
vi.mock("@/lib/callsign", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/callsign")>()),
  claimCallsign: vi.fn(),
}));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  economyTx: (fn: (tx: unknown) => unknown) =>
    fn({ user: { create: mocks.userCreate, findFirst: mocks.findFirst } }),
}));

import { POST } from "@/app/api/auth/register/route";

beforeEach(() => {
  mocks.userCreate.mockReset().mockResolvedValue({ id: "user-1" });
  mocks.findFirst.mockReset().mockResolvedValue(null);
});

describe("email registration", () => {
  it("creates the pilot with the same starter gear as every other sign-up path", async () => {
    const response = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ pilotName: "NovaPilot", email: "nova@example.com", password: "correct horse" }),
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.userCreate).toHaveBeenCalledTimes(1);
    expect(mocks.userCreate.mock.calls[0][0].data.pilotState.create.inventory).toEqual({ create: starterGearItems() });
    expect(mocks.userCreate.mock.calls[0][0].data.pilotState.create).toMatchObject({
      lastDockAt: new Date(0),
      lastFabAt: new Date(0),
    });
  });
});
