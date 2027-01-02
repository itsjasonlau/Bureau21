/** What a raid is likely to cost, from playing out sample fights with the real battle code. */
import { resolveBattle, salvage } from "@/lib/fleet/battle";
import { TONS_PER_ALLOY } from "@/lib/fleet/config";
import { isEmpty, pirateFleet, tonsOf } from "@/lib/fleet/rules";
import type { ShipCounts } from "@/lib/fleet/types";

const SAMPLES = 120;

export interface LossForecast {
  /** Average tons lost, win or lose. */
  tons: number;
  /** Four fights in five cost between these. */
  low: number;
  high: number;
  /** Alloy to build the average loss again, less what comes back from wrecks. */
  alloy: number;
}

const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** The pirates' mix is drawn per fight, as the server draws it. */
export function forecastRaid(ships: ShipCounts, pirateTons: number): LossForecast | null {
  if (isEmpty(ships)) return null;
  const fights = Array.from({ length: SAMPLES }, (_, i) => {
    const seed = `forecast-${i}`;
    const outcome = resolveBattle({ attacker: ships, defender: pirateFleet(pirateTons, seed), seed });
    return { tons: tonsOf(outcome.attackerLost), salvaged: salvage(outcome).attackerAlloy };
  });
  const sorted = fights.map((fight) => fight.tons).sort((a, b) => a - b);
  const tons = average(sorted);
  return {
    tons,
    low: sorted[Math.floor(SAMPLES * 0.1)],
    high: sorted[Math.ceil(SAMPLES * 0.9) - 1],
    alloy: Math.max(0, tons / TONS_PER_ALLOY - average(fights.map((fight) => fight.salvaged))),
  };
}

/** An estimate without false precision. */
export function roughly(value: number): number {
  const step = value < 20 ? 1 : value < 200 ? 5 : 10;
  return Math.round(value / step) * step;
}
