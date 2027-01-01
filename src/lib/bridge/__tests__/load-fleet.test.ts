import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ presence: vi.fn(), ensureYard: vi.fn(), readFleetState: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { pilotState: { findUniqueOrThrow: db.presence } } }));
vi.mock("@/lib/fleet/server/state", () => ({ readFleetState: db.readFleetState }));
vi.mock("@/lib/fleet/server/db", () => ({ ensureYard: db.ensureYard, isMissingTable: () => false }));
vi.mock("@/lib/fleet/server/raid", () => ({ raidsUsedToday: () => 0 }));

import { loadBridgeFleet } from "@/lib/bridge/load-fleet";

const NOW = new Date("2027-01-05T04:00:00Z");
const WHO = { userId: "u", pilotId: "p" };
const presence = (over = {}) => ({
  ore: 7, credits: 100, shipyard: null, user: { createdAt: NOW },
  _count: { hangar: 0, shipOrders: 0, fleets: 0, holdings: 0 }, ...over,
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

  it("reads the fleet once there is land to hold", async () => {
    db.presence.mockResolvedValue(presence({ _count: { hangar: 0, shipOrders: 0, fleets: 0, holdings: 1 } }));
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
