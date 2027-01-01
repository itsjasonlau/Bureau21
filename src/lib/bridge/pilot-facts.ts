import { resolveGymEnergy } from "@/lib/gym";
import { applyPassiveRegeneration, FUEL_REGEN_MS, MOTIVATION_REGEN_MS, regenMotivation } from "@/lib/vitals";

type Moment = Date | string;

/** The pilot fields the Bridge reasons about. Fits a database row and the game API's JSON. */
export interface PilotRow {
  level: number;
  unspentPoints: number;
  fuel: number;
  hull: number;
  lifeForce: number;
  motivation: number;
  ore: number;
  credits: number;
  endurance: number;
  gymStreak: number;
  gymEnergy: number;
  lastGymEnergyAt: Moment;
  lastFuelRegen: Moment;
  lastMotivationAt: Moment;
  lastOutpostClaim: Moment | null;
  lastGymAt: Moment | null;
  lastSimTrainAt: Moment | null;
}

export interface LiveVitals {
  fuel: number;
  hull: number;
  motivation: number;
  lifeForce: number;
}

/** Everything an action can ask for. */
export interface Means extends LiveVitals {
  ore: number;
  credits: number;
  gymEnergy: number;
}

/** Vitals as the server will count them at `nowMs`. */
export function liveVitals(pilot: PilotRow, nowMs: number): LiveVitals {
  const now = new Date(nowMs);
  const { fuel, hull, lifeForce } = applyPassiveRegeneration({ ...pilot, lastFuelRegen: new Date(pilot.lastFuelRegen) }, now);
  const { motivation } = regenMotivation({ ...pilot, lastMotivationAt: new Date(pilot.lastMotivationAt) }, now);
  return { fuel, hull, motivation, lifeForce };
}

export function liveMeans(pilot: PilotRow, nowMs: number): Means {
  const gym = resolveGymEnergy({ ...pilot, lastGymEnergyAt: new Date(pilot.lastGymEnergyAt) }, new Date(nowMs));
  return { ...liveVitals(pilot, nowMs), ore: pilot.ore, credits: pilot.credits, gymEnergy: gym.energy };
}

/** When the tank reaches `target`. Fuel lands on a fixed 30 second clock, not 30 seconds after the last use. */
export function fuelReadyAt(fuel: number, target: number, nowMs: number): number {
  if (fuel >= target) return nowMs;
  return (Math.floor(nowMs / FUEL_REGEN_MS) + target - fuel) * FUEL_REGEN_MS;
}

/** When motivation reaches `target`, counted from the stored row. */
export function motivationReadyAt(pilot: Pick<PilotRow, "motivation" | "lastMotivationAt">, target: number): number {
  const since = new Date(pilot.lastMotivationAt).getTime();
  return since + Math.max(0, target - pilot.motivation) * MOTIVATION_REGEN_MS;
}
