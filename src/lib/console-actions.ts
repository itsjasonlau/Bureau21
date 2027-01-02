import { PATROL_HULL_BALANCE, SCAN_BALANCE } from "@/lib/balance";
import { isHullTooLowToPatrol } from "@/lib/station-actions";
import { HULL_CAP } from "@/lib/vitals";

/** What each pilot console action pays and costs. The action route charges these, and the buttons show them. */

export type ConsoleAction = "scan" | "mine" | "patrol" | "repair" | "jump";

export const BASE_ACTIONS: Record<
  Exclude<ConsoleAction, "repair">,
  { credits: number; xp: number; hullDamage: number; fuelCost: number }
> = {
  // Scan fuel is rolled per scan (scanFuelCost): 1 fuel 40% of the time.
  scan: { credits: 8, xp: 12, hullDamage: 0, fuelCost: 0 },
  mine: { credits: 24, xp: 18, hullDamage: 0, fuelCost: 1 },
  patrol: { credits: 16, xp: 30, hullDamage: 6, fuelCost: 2 },
  jump: { credits: 35, xp: 42, hullDamage: 0, fuelCost: 3 },
};

export const REPAIR = { COST: 20, HULL: 22, XP: 6 } as const;

/** Fuel that must be in the tank before the action can start. */
export function fuelNeeded(action: ConsoleAction): number {
  if (action === "repair") return 0;
  return action === "scan" ? SCAN_BALANCE.MIN_FUEL : BASE_ACTIONS[action].fuelCost;
}

export function fuelCostLabel(action: ConsoleAction): string {
  if (action === "repair") return "No fuel";
  if (action === "scan") return `${SCAN_BALANCE.MIN_FUEL} fuel, ${SCAN_BALANCE.FUEL_BURN_CHANCE * 100}% of the time`;
  return `${fuelNeeded(action)} fuel`;
}

export type ActionBlock = { kind: "fuel"; needed: number } | { kind: "hull" | "credits"; message: string };

/** Why the server would refuse this action right now, or null. */
export function actionBlock(
  action: ConsoleAction,
  pilot: { fuel: number; hull: number; credits: number },
): ActionBlock | null {
  if (action === "repair") {
    if (pilot.hull >= HULL_CAP) return { kind: "hull", message: "Hull is already full" };
    return pilot.credits < REPAIR.COST ? { kind: "credits", message: `Needs ${REPAIR.COST} credits` } : null;
  }
  if (pilot.fuel < fuelNeeded(action)) return { kind: "fuel", needed: fuelNeeded(action) };
  if (action === "patrol" && isHullTooLowToPatrol(pilot.hull)) {
    return { kind: "hull", message: `Needs ${PATROL_HULL_BALANCE.MIN_HULL}% hull. Repair first` };
  }
  return null;
}
