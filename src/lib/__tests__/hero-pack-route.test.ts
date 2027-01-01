import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  heroCount: vi.fn(),
  heroFindFirst: vi.fn(),
  heroCreate: vi.fn(),
  heroUpdate: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/prisma", () => ({ prisma: { playerHero: { count: mocks.heroCount } } }));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  economyTx: (run: (tx: unknown) => unknown) =>
    run({ playerHero: { count: mocks.heroCount, findFirst: mocks.heroFindFirst, create: mocks.heroCreate, update: mocks.heroUpdate } }),
}));

import { POST } from "@/app/api/game/heroes/pack/route";
import { HERO_TEMPLATES } from "@/lib/hero-data";
import { hktDayStart } from "@/lib/hkt";
import { mechaOffer } from "@/lib/mecha-offer";

const NOW = new Date("2026-03-10T04:00:00Z"); // 12:00 HKT

function openPack(body: string): Promise<Response> {
  return POST(new Request("http://localhost/api", { method: "POST", body }));
}

let userSeq = 0;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `pack-${userSeq}`, name: "Nova" });
  mocks.getOrCreatePilotState.mockResolvedValue({ id: "pilot-1", credits: 50_000, lastPackAt: null });
  mocks.heroCount.mockResolvedValue(0);
  mocks.heroFindFirst.mockResolvedValue(null);
  mocks.heroCreate.mockImplementation(async ({ data }) => ({ ...data, id: "hero-1", createdAt: new Date(0) }));
  mocks.heroUpdate.mockImplementation(async ({ where, data }) => ({ ...where, ...data, createdAt: new Date(0) }));
  mocks.guardedPilotUpdate.mockResolvedValue({ id: "pilot-1" });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("picking today's mecha", () => {
  const offer = mechaOffer(NOW);
  const pick = (heroSlug: string, day = offer.day) => openPack(JSON.stringify({ heroSlug, day }));

  it("grants exactly the mecha picked and claims the HKT day, never touching credits", async () => {
    for (const mecha of offer.mechas) {
      mocks.guardedPilotUpdate.mockClear();
      const response = await pick(mecha.slug);

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ isNew: true, hero: { heroSlug: mecha.slug } });
      expect(mocks.guardedPilotUpdate).toHaveBeenCalledTimes(1);
      expect(mocks.guardedPilotUpdate.mock.calls[0].slice(2)).toEqual([
        { OR: [{ lastPackAt: null }, { lastPackAt: { lt: hktDayStart(NOW) } }] },
        { lastPackAt: NOW },
      ]);
    }
  });

  it("gives XP to a mecha the pilot already has", async () => {
    mocks.heroFindFirst.mockResolvedValue({ id: "hero-9", heroSlug: offer.mechas[0].slug, xp: 10, level: 1 });

    const response = await pick(offer.mechas[0].slug);

    expect(await response.json()).toMatchObject({ isNew: false, xpGain: 30, hero: { xp: 40 } });
    expect(mocks.heroCreate).not.toHaveBeenCalled();
  });

  it("refuses a mecha that is not in today's set", async () => {
    const other = HERO_TEMPLATES.find((t) => !offer.mechas.includes(t))!;

    expect((await pick(other.slug)).status).toBe(400);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("refuses a page left open since another day", async () => {
    const response = await pick(offer.mechas[0].slug, "2026-03-09");

    expect(response.status).toBe(409);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("refuses a second pick on the same HKT day", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue({ id: "pilot-1", lastPackAt: hktDayStart(NOW) });

    expect((await pick(offer.mechas[0].slug)).status).toBe(429);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("grants nothing when a racing request claimed the day first", async () => {
    mocks.guardedPilotUpdate.mockResolvedValue(null);

    expect((await pick(offer.mechas[0].slug)).status).toBe(429);
    expect(mocks.heroCreate).not.toHaveBeenCalled();
  });

  it("keeps the claim unspent when the roster is full", async () => {
    mocks.heroCount.mockResolvedValue(15);

    expect((await pick(offer.mechas[0].slug)).status).toBe(409);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("refuses the retired random packs and a malformed body", async () => {
    for (const body of ['{"type":"free"}', '{"type":"credit"}', "not json"]) {
      expect((await openPack(body)).status).toBe(400);
    }
    expect(mocks.heroCreate).not.toHaveBeenCalled();
  });
});
