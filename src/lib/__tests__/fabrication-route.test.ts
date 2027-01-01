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

import { POST } from "@/app/api/game/fabrication/route";
import { INVENTORY_CAP } from "@/lib/constants";
import { ITEM_TEMPLATES } from "@/lib/item-data";

const post = (body: unknown) => POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));

let userSeq = 0;
const pilot = (overrides = {}) => ({
  id: "pilot-1", credits: 5_000, ore: 100, motivation: 200, lastMotivationAt: new Date(), createdAt: new Date(0), ...overrides,
});

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `fabrication-${userSeq}`, name: "Nova" });
  mocks.getOrCreatePilotState.mockResolvedValue(pilot());
  mocks.guardedPilotUpdate.mockResolvedValue({ id: "pilot-1", credits: 1, motivation: 2, ore: 3 });
  mocks.itemCount.mockResolvedValue(INVENTORY_CAP - 1);
});

const ORE_BY_TIER: Record<number, number> = { 1: 10, 2: 25, 3: 50 };

describe("crafting", () => {
  it("makes exactly the item chosen, for its tier's ore price, with no roll", async () => {
    for (const item of ITEM_TEMPLATES) {
      mocks.guardedPilotUpdate.mockClear();
      userSeq += 1;
      mocks.requireUser.mockResolvedValue({ ok: true, userId: `fabrication-${userSeq}`, name: "Nova" });
      const response = await post({ action: "craft", itemName: item.name });

      expect(response.status).toBe(200);
      const ore = ORE_BY_TIER[item.tier];
      expect(mocks.guardedPilotUpdate.mock.calls[0].slice(2)).toEqual([{ ore: { gte: ore } }, { ore: { decrement: ore } }]);
      expect(mocks.itemCreate.mock.lastCall![0].data).toMatchObject({ name: item.name, type: item.type, tier: item.tier });
    }
    expect(mocks.secureRandom).not.toHaveBeenCalled();
  });

  it("refuses an unknown item and the old random craft", async () => {
    expect((await post({ action: "craft", itemName: "God Card" })).status).toBe(400);
    expect((await post({ action: "craft", tier: 3 })).status).toBe(400);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("refuses when the inventory is full, rolling the ore back", async () => {
    mocks.itemCount.mockResolvedValue(INVENTORY_CAP);
    const response = await post({ action: "craft", itemName: ITEM_TEMPLATES[0].name });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Inventory full (20/20)");
    expect(mocks.itemCreate).not.toHaveBeenCalled();
  });

  it("creates nothing without the ore", async () => {
    mocks.guardedPilotUpdate.mockResolvedValue(null);
    expect((await post({ action: "craft", itemName: ITEM_TEMPLATES[0].name })).status).toBe(400);
    expect(mocks.itemCreate).not.toHaveBeenCalled();
  });
});
