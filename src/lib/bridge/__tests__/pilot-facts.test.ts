import { describe, expect, it } from "vitest";
import { fuelReadyAt, liveVitals, motivationReadyAt, type PilotRow } from "@/lib/bridge/pilot-facts";
import { MINUTE, NOW } from "./fixtures";

const row: PilotRow = {
  level: 1, unspentPoints: 0, fuel: 0, hull: 50, lifeForce: 10, motivation: 0, ore: 0, credits: 0,
  endurance: 1, gymStreak: 0, gymEnergy: 0, lastGymEnergyAt: new Date(NOW),
  lastFuelRegen: new Date(NOW), lastMotivationAt: new Date(NOW).toISOString(), lastOutpostClaim: null, lastGymAt: null, lastSimTrainAt: null,
};

describe("recharge times", () => {
  it.each([1, 3, 10])("promises %i fuel exactly when the server counts it", (target) => {
    const now = NOW + 12_345;
    const ready = fuelReadyAt(0, target, now);
    expect(liveVitals(row, ready).fuel).toBeGreaterThanOrEqual(target);
    expect(liveVitals(row, ready - 1).fuel).toBeLessThan(target);
  });

  it("promises motivation exactly when the server counts it", () => {
    const ready = motivationReadyAt(row, 15);
    expect(ready).toBe(NOW + 15 * 15 * MINUTE);
    expect(liveVitals(row, ready).motivation).toBe(15);
    expect(liveVitals(row, ready - 1).motivation).toBe(14);
  });

  it("is ready now when there is already enough", () => {
    expect(fuelReadyAt(5, 3, NOW)).toBe(NOW);
  });
});
