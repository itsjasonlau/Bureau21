import { describe, expect, it } from "vitest";
import { resolveBattle } from "@/lib/fleet/battle";
import { NO_SHIPS } from "@/lib/fleet/config";
import { pirateFleet, tonsOf } from "@/lib/fleet/rules";
import { forecastRaid, roughly } from "@/lib/fleet-view/forecast";

const fleet = { clerk: 300, bailiff: 60, inspector: 20 };

describe("raid forecast", () => {
  it("has nothing to say without ships", () => {
    expect(forecastRaid(NO_SHIPS, 1_000)).toBeNull();
  });

  it("agrees with fights it has not sampled", () => {
    const lost = Array.from({ length: 2_000 }, (_, i) =>
      tonsOf(resolveBattle({ attacker: fleet, defender: pirateFleet(1_000, `real-${i}`), seed: `real-${i}` }).attackerLost),
    );
    const forecast = forecastRaid(fleet, 1_000)!;
    const real = lost.reduce((a, b) => a + b, 0) / lost.length;
    expect(Math.abs(forecast.tons - real) / real).toBeLessThan(0.08);
    const inRange = lost.filter((tons) => tons >= forecast.low && tons <= forecast.high).length / lost.length;
    expect(inRange).toBeGreaterThan(0.7);
    expect(inRange).toBeLessThan(0.92);
  });

  it("costs less against weaker pirates", () => {
    expect(forecastRaid(fleet, 60)!.tons).toBeLessThan(forecastRaid(fleet, 1_000)!.tons);
  });

  it("rounds estimates coarsely", () => {
    expect([7.4, 63, 447].map(roughly)).toEqual([7, 65, 450]);
  });
});
