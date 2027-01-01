import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  heroCount: vi.fn(),
  heroFindFirst: vi.fn(),
  heroCreate: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/prisma", () => ({ prisma: { playerHero: { count: mocks.heroCount } } }));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  economyTx: (run: (tx: unknown) => unknown) =>
    run({ playerHero: { count: mocks.heroCount, findFirst: mocks.heroFindFirst, create: mocks.heroCreate } }),
}));

import { POST } from "@/app/api/game/heroes/pack/route";

function openPack(body: string): Promise<Response> {
  return POST(new Request("http://localhost/api", { method: "POST", body }));
}

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `pack-${userSeq}`, name: "Nova" });
  mocks.getOrCreatePilotState.mockResolvedValue({ id: "pilot-1", credits: 50_000, lastPackAt: null });
  mocks.heroCount.mockResolvedValue(0);
  mocks.heroFindFirst.mockResolvedValue(null);
  mocks.heroCreate.mockImplementation(async ({ data }) => ({ ...data, id: "hero-1", createdAt: new Date(0) }));
  mocks.guardedPilotUpdate.mockResolvedValue({ id: "pilot-1" });
});

describe("mecha packs", () => {
  it("refuses the retired paid pack without charging or granting", async () => {
    const response = await openPack(JSON.stringify({ type: "credit" }));

    expect(response.status).toBe(400);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
    expect(mocks.heroCreate).not.toHaveBeenCalled();
  });

  it("opens the free pack by claiming the cooldown, never touching credits", async () => {
    const response = await openPack(JSON.stringify({ type: "free" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ isNew: true, hero: { id: "hero-1" } });
    expect(mocks.guardedPilotUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.guardedPilotUpdate.mock.calls[0][3]).toEqual({ lastPackAt: expect.any(Date) });
  });

  it("keeps the free pack on its 24h cooldown", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue({ id: "pilot-1", credits: 50_000, lastPackAt: new Date() });

    const response = await openPack(JSON.stringify({ type: "free" }));

    expect(response.status).toBe(429);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("answers a malformed body with 400", async () => {
    expect((await openPack("not json")).status).toBe(400);
  });
});
