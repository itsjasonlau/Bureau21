import type { FirstSessionStep } from "@/lib/first-session";
import { RAIDS, RAIDS_PER_DAY, TONS_PER_ALLOY, YARD } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState } from "@/lib/fleet/types";
import { formatDuration, formatNumber } from "@/lib/fleet-view/format";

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

const FIRST_ORDER_TIME = formatDuration(YARD.FIRST_ORDER_MAX_MS);
/** Only a pilot with more alloy than the quick order covers needs to hear the limit. */
const firstOrderLimit = (state: FleetState): string =>
  state.alloy > YARD.FIRST_ORDER_MAX_ALLOY ? `, up to ${YARD.FIRST_ORDER_MAX_ALLOY} alloy,` : "";
export const firstOrderNote = (state: FleetState): string =>
  `Your first order${firstOrderLimit(state)} takes ${FIRST_ORDER_TIME} at most.`;
const TOP_PAY = formatNumber(Math.max(...Object.values(RAIDS).map((raid) => raid.credits)));

const FLEET_STEPS: readonly Omit<PathStep, "done">[] = [
  { id: "ore", label: "Mine ore", hint: "Dig at the Mining Rig.", href: MINING_HREF },
  { id: "smelt", label: "Smelt alloy", hint: "1 ore makes 1 alloy.", href: `${YARD_HREF}#smelter` },
  { id: "order", label: "Order ships", hint: `1 alloy builds ${TONS_PER_ALLOY} tons.`, href: `${YARD_HREF}#order` },
  { id: "raid", label: "Win a raid", hint: `${RAIDS_PER_DAY} a day, paying up to ${TOP_PAY} credits.`, href: "/war#raids" },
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
  const hintFor = (step: (typeof FLEET_STEPS)[number]) =>
    step.id === "order" && state.isFirstOrder ? `Your first${firstOrderLimit(state)} takes ${FIRST_ORDER_TIME} at most.` : step.hint;
  return FLEET_STEPS.map((step, index) => ({ ...step, hint: hintFor(step), done: index < done }));
}
