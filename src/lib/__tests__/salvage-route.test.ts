import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  recordContractProgress: vi.fn(),
  itemCreate: vi.fn(),
  itemCount: vi.fn(),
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
  economyTx: (run: (tx: unknown) => unknown) => run({ inventoryItem: { create: mocks.itemCreate, count: mocks.itemCount } }),
}));

import { POST } from "@/app/api/game/salvage-yard/route";
import { SALVAGE_PRICES } from "@/lib/balance";
import { INVENTORY_CAP } from "@/lib/constants";
import { ARMORY_PRICES, ITEM_TEMPLATES } from "@/lib/item-data";
import { pawnValue } from "@/lib/pawn";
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
  mocks.itemCount.mockResolvedValue(INVENTORY_CAP - 1);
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

  it("never offers an item the pawn shop buys for as much as it cost, on any day", () => {
    const offered = new Set<string>();
    for (let i = 0; i < 400; i++) {
      for (const item of salvageOffer(day(i)).items) {
        offered.add(item.name);
        expect(pawnValue(item) ?? 0, item.name).toBeLessThan(item.price.credits);
      }
    }
    expect([...offered].sort()).toEqual(ITEM_TEMPLATES.map((t) => t.name).sort());
  });

  it("costs fewer credits than the Armory", () => {
    for (const tier of [1, 2, 3] as const) expect(SALVAGE_PRICES[tier].credits).toBeLessThan(ARMORY_PRICES[tier]);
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

  it("refuses when the inventory is full, rolling the charge back", async () => {
    mocks.itemCount.mockResolvedValue(INVENTORY_CAP);
    const response = await post({ itemName: offer.items[0].name, day: offer.day });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Inventory full (20/20)");
    expect(mocks.itemCreate).not.toHaveBeenCalled();
    expect(mocks.recordContractProgress).not.toHaveBeenCalled();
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
