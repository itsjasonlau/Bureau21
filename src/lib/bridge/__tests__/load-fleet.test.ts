import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  presence: vi.fn(), ensureYard: vi.fn(), readFleetState: vi.fn(), openOrders: vi.fn(), land: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: {
  pilotState: { findUniqueOrThrow: db.presence }, shipOrder: { count: db.openOrders }, landTenure: { findMany: db.land },
} }));
vi.mock("@/lib/fleet/server/state", () => ({ readFleetState: db.readFleetState }));
vi.mock("@/lib/fleet/server/db", () => ({ ensureYard: db.ensureYard, isMissingTable: () => false }));
vi.mock("@/lib/fleet/server/raid", () => ({ raidsUsedToday: () => 0 }));

import { loadBridgeFleet } from "@/lib/bridge/load-fleet";
import { DOCK_UPGRADES, YARD } from "@/lib/fleet/config";

const NOW = new Date("2027-01-05T04:00:00Z");
const WHO = { userId: "u", pilotId: "p" };
const presence = (over = {}) => ({
  ore: 7, credits: 100, shipyard: null, user: { createdAt: NOW },
  _count: { hangar: 0, shipOrders: 0, fleets: 0, holdings: 0, land: 0 }, ...over,
});
const DAY = 24 * 60 * 60 * 1000;
const yard = (over = {}) => ({
  alloy: 0, capacity: 0, capacityPart: 0, capacityAt: new Date(NOW.getTime() - DAY), dockLevel: 0, raidsFinished: 0, ...over,
});

describe("loadBridgeFleet", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("makes no full fleet read for a pilot who owns nothing", async () => {
    db.presence.mockResolvedValue(presence());
    const loaded = await loadBridgeFleet(WHO, NOW);
    expect(loaded).toMatchObject({ hasFleet: false, state: { ore: 7, alloy: 0, fleets: [] } });
    expect(db.readFleetState).not.toHaveBeenCalled();
  });

  it("asks nothing more about a brand new pilot, whose first order is still to come", async () => {
    db.presence.mockResolvedValue(presence());
    const loaded = await loadBridgeFleet(WHO, NOW);
    expect(loaded?.state).toMatchObject({
      isFirstOrder: true, capacityPerDay: YARD.CAPACITY_PER_DAY, dockLevel: 0, dockMax: YARD.DOCK_TONS,
      dockLevelMax: DOCK_UPGRADES.length, dockUpgrade: { level: 0, ...DOCK_UPGRADES[0], dockMax: YARD.DOCK_TONS + YARD.DOCK_STEP_TONS },
    });
    expect(db.openOrders).not.toHaveBeenCalled();
    expect(db.land).not.toHaveBeenCalled();
  });

  it("knows a pilot who lost everything has ordered before and kept their dock", async () => {
    db.presence.mockResolvedValue(presence({ shipyard: yard({ dockLevel: 2 }), _count: { hangar: 0, shipOrders: 4, fleets: 0, holdings: 0, land: 0 } }));
    db.openOrders.mockResolvedValue(0);
    const loaded = await loadBridgeFleet(WHO, NOW);
    expect(loaded).toMatchObject({
      hasFleet: false, state: { isFirstOrder: false, dockLevel: 2, dockMax: YARD.DOCK_TONS + 2 * YARD.DOCK_STEP_TONS, dockUpgrade: { level: 2 } },
    });
  });

  it("reads the full fleet while an order is open", async () => {
    db.presence.mockResolvedValue(presence({ shipyard: yard(), _count: { hangar: 0, shipOrders: 1, fleets: 0, holdings: 0, land: 0 } }));
    db.openOrders.mockResolvedValue(1);
    db.readFleetState.mockResolvedValue({ ore: 1 });
    expect(await loadBridgeFleet(WHO, NOW)).toMatchObject({ hasFleet: true });
  });

  it("counts yard time at the higher rate while land was held, though it is gone now", async () => {
    db.presence.mockResolvedValue(presence({ shipyard: yard(), _count: { hangar: 0, shipOrders: 0, fleets: 0, holdings: 0, land: 1 } }));
    db.land.mockResolvedValue([{ startsAt: new Date(NOW.getTime() - 3 * DAY), endsAt: new Date(NOW.getTime() - DAY / 2) }]);
    const loaded = await loadBridgeFleet(WHO, NOW);
    expect(loaded?.state).toMatchObject({
      capacity: YARD.CAPACITY_PER_DAY + YARD.CAPACITY_PER_HOLDING_PER_DAY / 2, capacityPerDay: YARD.CAPACITY_PER_DAY,
    });
  });

  it("reads the fleet once there is land to hold", async () => {
    db.presence.mockResolvedValue(presence({ _count: { hangar: 0, shipOrders: 0, fleets: 0, holdings: 1, land: 1 } }));
    db.readFleetState.mockResolvedValue({ ore: 1 });
    expect(await loadBridgeFleet(WHO, NOW)).toEqual({ hasFleet: true, state: { ore: 1 } });
  });

  it("lets the page ask the API itself after a failed read", async () => {
    db.presence.mockRejectedValue(new Error("down"));
    expect(await loadBridgeFleet(WHO, NOW)).toEqual({ state: null, hasFleet: true });
  });

  it("leaves fleets out when the tables are missing", async () => {
    db.presence.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("no table", { code: "P2021", clientVersion: "6" }));
    expect(await loadBridgeFleet(WHO, NOW)).toBeNull();
  });
});
