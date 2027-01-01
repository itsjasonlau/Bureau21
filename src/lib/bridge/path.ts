import type { FirstSessionStep } from "@/lib/first-session";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState } from "@/lib/fleet/types";

export type FleetStepId = "ore" | "smelt" | "order" | "raid" | "land";

export interface PathStep {
  id: FirstSessionStep["id"] | FleetStepId;
  label: string;
  hint: string;
  href: string;
  done: boolean;
}

export const YARD_HREF = "/station/shipyard";
export const MINING_HREF = "/primaris/mining-rig";

export const ownLand = (state: FleetState) => state.holdings.filter((holding) => holding.owner?.isYou);

export const hasWonRaid = (state: FleetState): boolean =>
  state.landConditions.every((condition) => condition.key !== "raid" || condition.met);

const FLEET_STEPS: readonly Omit<PathStep, "done">[] = [
  { id: "ore", label: "Mine ore", hint: "Dig at the Mining Rig.", href: MINING_HREF },
  { id: "smelt", label: "Smelt alloy", hint: "1 ore makes 1 alloy.", href: `${YARD_HREF}#smelter` },
  { id: "order", label: "Order ships", hint: "1 alloy builds 10 tons.", href: `${YARD_HREF}#order` },
  { id: "raid", label: "Win a raid", hint: "Three raids a day.", href: "/war#raids" },
  { id: "land", label: "Take pirate land", hint: "Every place gives a bonus.", href: "/war#map" },
];

function furthestStep(state: FleetState): number {
  const hasTakenLand = state.reports.some((report) => report.landTaken && report.winner === report.you);
  if (ownLand(state).length > 0 || hasTakenLand) return 5;
  if (hasWonRaid(state)) return 4;
  if (tonsOf(state.hangar) > 0 || state.orders.length > 0 || state.fleets.length > 0) return 3;
  if (state.alloy > 0) return 2;
  return state.ore > 0 ? 1 : 0;
}

/** The fleet half of the path. Reaching a later step counts every earlier one as done. */
export function fleetPathSteps(state: FleetState): PathStep[] {
  const done = furthestStep(state);
  return FLEET_STEPS.map((step, index) => ({ ...step, done: index < done }));
}
