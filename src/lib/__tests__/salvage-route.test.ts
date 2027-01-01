import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  recordContractProgress: vi.fn(),
  itemCreate: vi.fn(),
  secureRandom: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/daily-contracts-store", () => ({ recordContractProgress: mocks.recordContractProgress }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/secure-random", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/secure-random")>()),
  secureRandom: mocks.secureRandom,
}));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  economyTx: (run: (tx: unknown) => unknown) => run({ inventoryItem: { create: mocks.itemCreate } }),
}));

import { POST } from "@/app/api/game/salvage/route";
import { SALVAGE_PRICES } from "@/lib/balance";
import { ARMORY_PRICES, ITEM_TEMPLATES } from "@/lib/item-data";
import { salvageOffer } from "@/lib/salvage-offer";

const post = (body: unknown) => POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));

let userSeq = 0;
const pilot = (overrides = {}) => ({
  id: "pilot-1", credits: 5_000, ore: 100, motivation: 200, lastMotivationAt: new Date(), createdAt: new Date(0), ...overrides,
});

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `salvage-${userSeq}`, name: "Nova" });
  mocks.getOrCreatePilotState.mockResolvedValue(pilot());
  mocks.guardedPilotUpdate.mockResolvedValue({ id: "pilot-1", credits: 1, motivation: 2, ore: 3 });
});

describe("salvageOffer", () => {
  const day = (offset: number, ms = 0) => new Date(Date.parse("2026-12-31T16:00:00Z") + offset * 86_400_000 + ms);
  const names = (date: Date) => salvageOffer(date).items.map((item) => item.name);

  it("offers one item of each tier, the same all day and all new the next", () => {
    for (let i = 0; i < 30; i++) {
      expect(salvageOffer(day(i)).items.map((item) => item.tier)).toEqual([1, 2, 3]);
      expect(names(day(i, 86_399_999))).toEqual(names(day(i)));
      expect(names(day(i + 1)).some((name) => names(day(i)).includes(name))).toBe(false);
    }
  });

  it("brings every item round within four days", () => {
    expect(new Set([0, 1, 2, 3].flatMap((i) => names(day(i)))).size).toBe(ITEM_TEMPLATES.length);
  });

  it("gives at least the old draw's gear value per credit and per motivation, and at most 10 percent more", () => {
    const oldValue = 0.45 * (0.7 * ARMORY_PRICES[1] + 0.25 * ARMORY_PRICES[2] + 0.05 * ARMORY_PRICES[3]);
    for (const tier of [1, 2, 3] as const) {
      const perCredit = ARMORY_PRICES[tier] / SALVAGE_PRICES[tier].credits / (oldValue / 200);
      const perMotivation = ARMORY_PRICES[tier] / SALVAGE_PRICES[tier].motivation / (oldValue / 10);
      for (const ratio of [perCredit, perMotivation]) {
        expect(ratio).toBeGreaterThanOrEqual(1);
        expect(ratio).toBeLessThanOrEqual(1.1);
      }
    }
  });
});

describe("taking a salvage item", () => {
  const offer = salvageOffer(new Date());

  it("always gives the item picked, for its fixed price", async () => {
    for (const item of offer.items) {
      mocks.guardedPilotUpdate.mockClear();
      const response = await post({ itemName: item.name, day: offer.day });

      expect(response.status).toBe(200);
      expect(mocks.guardedPilotUpdate.mock.calls[0][2]).toMatchObject({ credits: { gte: item.price.credits } });
      expect(mocks.guardedPilotUpdate.mock.calls[0][3]).toMatchObject({
        credits: { decrement: item.price.credits },
        motivation: 200 - item.price.motivation,
      });
      expect(mocks.itemCreate.mock.lastCall![0].data).toMatchObject({ name: item.name, tier: item.tier });
    }
    expect(mocks.secureRandom).not.toHaveBeenCalled();
    expect(mocks.recordContractProgress).toHaveBeenCalledWith("pilot-1", "salvage");
  });

  it("refuses an item that is not out today, another day's page and the old blind search", async () => {
    const other = ITEM_TEMPLATES.find((t) => !offer.items.some((item) => item.name === t.name))!;
    expect((await post({ itemName: other.name, day: offer.day })).status).toBe(400);
    expect((await post({ itemName: offer.items[0].name, day: "2020-01-01" })).status).toBe(409);
    expect((await post({})).status).toBe(400);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("gives nothing when the pilot cannot pay or another request got there first", async () => {
    const pick = { itemName: offer.items[0].name, day: offer.day };
    mocks.getOrCreatePilotState.mockResolvedValue(pilot({ credits: offer.items[0].price.credits - 1 }));
    expect((await post(pick)).status).toBe(400);
    mocks.getOrCreatePilotState.mockResolvedValue(pilot({ motivation: offer.items[0].price.motivation - 1 }));
    expect((await post(pick)).status).toBe(400);
    mocks.getOrCreatePilotState.mockResolvedValue(pilot());
    mocks.guardedPilotUpdate.mockResolvedValue(null);
    expect((await post(pick)).status).toBe(409);
    expect(mocks.itemCreate).not.toHaveBeenCalled();
    expect(mocks.recordContractProgress).not.toHaveBeenCalled();
  });
});
