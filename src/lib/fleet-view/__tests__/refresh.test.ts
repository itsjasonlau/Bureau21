import { describe, expect, it } from "vitest";
import { NO_SHIPS } from "@/lib/fleet/config";
import type { FleetState } from "@/lib/fleet/types";
import { EVENT_DELAY_MS, isNotOpen, POLL_MS, refreshDelay } from "@/lib/fleet-view/refresh";

const NOW = Date.parse("2027-01-05T09:20:00Z");

function stateDueIn(ms: number | null): FleetState {
  return {
    now: new Date(NOW).toISOString(), ore: 0, credits: 0, alloy: 0, capacity: 0, capacityMax: 180, buildCreditsPerAlloy: 20,
    dockUsed: 0, dockMax: 10_000, hangar: NO_SHIPS, raidsLeft: 3, landBlockedReason: null, landConditions: [], holdingLimit: 2,
    orders: ms === null ? [] : [{ id: "a", ship: "clerk", quantity: 10, completesAt: new Date(NOW + ms).toISOString() }],
    holdings: [], fleets: [], incoming: [], reports: [],
  };
}

describe("refreshDelay", () => {
  it("polls at a steady pace of 20 seconds or slower", () => {
    expect(POLL_MS).toBeGreaterThanOrEqual(20_000);
    expect(refreshDelay(stateDueIn(null), NOW, 0.5)).toBe(POLL_MS);
    expect(refreshDelay(stateDueIn(60 * 60 * 1000), NOW, 0)).toBe(POLL_MS);
    expect(refreshDelay(stateDueIn(-1000), NOW, 0)).toBe(POLL_MS);
  });

  it("refetches soon after a countdown ends, spread out at random", () => {
    expect(refreshDelay(stateDueIn(5_000), NOW, 0)).toBe(5_000 + EVENT_DELAY_MS.min);
    expect(refreshDelay(stateDueIn(5_000), NOW, 1)).toBe(5_000 + EVENT_DELAY_MS.min + EVENT_DELAY_MS.spread);
  });
});

describe("isNotOpen", () => {
  it("tells a closed feature from a busy server", () => {
    expect(isNotOpen(503, "The shipyard is not open yet. Check back soon.")).toBe(true);
    expect(isNotOpen(503, "Server busy. Try again.")).toBe(false);
    expect(isNotOpen(500, "not open")).toBe(false);
  });
});
