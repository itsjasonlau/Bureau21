import { GAME_CONSTANTS } from "@/lib/constants";
import { FUEL_CAP, FUEL_REGEN_MS, MOTIVATION_REGEN_MS, regenMotivation } from "@/lib/vitals";

/** Motivation as it was stored, and the moment (epoch ms) it was counted from. */
export interface MotivationSeed { value: number; at: number }

/** Fuel as it was stored, and the moment (epoch ms) it was read. */
export interface FuelSeed { value: number; at: number }

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;

const regen = (seed: MotivationSeed, now: number) =>
  regenMotivation({ motivation: seed.value, lastMotivationAt: new Date(seed.at) }, new Date(now));

export function motivationAt(seed: MotivationSeed, now: number): number {
  return regen(seed, now).motivation;
}

/** The new count after the server took its price, keeping the minutes already waited for the next point. */
export function afterSpend(seed: MotivationSeed, left: number, now: number): MotivationSeed {
  return { value: left, at: regen(seed, now).lastMotivationAt.getTime() };
}

/** Time until `cost` motivation is there: 0 when it already is, null when it can never be by waiting. */
export function msUntilMotivation(seed: MotivationSeed, cost: number, now: number): number | null {
  const current = regen(seed, now);
  const missing = cost - current.motivation;
  if (missing <= 0) return 0;
  if (cost > GAME_CONSTANTS.MOTIVATION_CAP_FREE) return null;
  return Math.max(0, current.lastMotivationAt.getTime() + missing * MOTIVATION_REGEN_MS - now);
}

/** Fuel comes back on a fixed clock, one point at every 30 second mark. */
export function fuelAt(seed: FuelSeed, now: number): number {
  const marks = Math.max(0, Math.floor(now / FUEL_REGEN_MS) - Math.floor(seed.at / FUEL_REGEN_MS));
  return seed.value >= FUEL_CAP ? seed.value : Math.min(FUEL_CAP, seed.value + marks);
}

export function msUntilFuel(seed: FuelSeed, cost: number, now: number): number {
  const missing = cost - fuelAt(seed, now);
  return missing <= 0 ? 0 : (Math.floor(now / FUEL_REGEN_MS) + missing) * FUEL_REGEN_MS - now;
}

/** "3 h 20 min", rounded up so the wait is never shorter than it says. */
export function waitText(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE_MS));
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
