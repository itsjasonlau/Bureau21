import { RAIDS, TONS_PER_ALLOY } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState } from "@/lib/fleet/types";
import { formatNumber, formatTons } from "@/lib/fleet-view/format";

export const FIRST_STEPS = ["Build ships", "Win a pirate raid", "Take pirate land"] as const;

export interface NextStep {
  /** Index into FIRST_STEPS. */
  current: 0 | 1;
  title: string;
  detail: string;
  /** When ships will be ready, if that is what the player is waiting for. */
  readyAt: string | null;
  action: { label: string; href: string };
}

export type FleetPage = "war" | "yard";

const SHIPYARD = "/station/shipyard";
const SMALLEST = RAIDS.picket;

export function isBeforeFirstRaid(state: FleetState): boolean {
  return state.landConditions.some((condition) => condition.key === "raid" && !condition.met);
}

function buildStep(state: FleetState, page: FleetPage): Pick<NextStep, "title" | "detail" | "action"> {
  const inYard = (anchor: string) => (page === "yard" ? `#${anchor}` : SHIPYARD);
  const isFirst = tonsOf(state.hangar) === 0;
  const alloyNeeded = Math.ceil((SMALLEST.tons - tonsOf(state.hangar)) / TONS_PER_ALLOY);
  if (state.alloy >= alloyNeeded) {
    return {
      title: isFirst ? "Build your first ships" : "Build a few more ships",
      detail: `You have ${formatNumber(state.alloy)} alloy, and each one builds ${TONS_PER_ALLOY} tons of ships. The smallest raid has ${formatTons(SMALLEST.tons)} of pirates.`,
      action: { label: page === "yard" ? "Order ships" : "Go to the Shipyard", href: inYard("order") },
    };
  }
  if (state.ore > 0) {
    return {
      title: "Smelt your ore into alloy",
      detail: `You have ${formatNumber(state.ore)} ore. Ships are built from alloy, and 1 ore makes 1 alloy.`,
      action: { label: page === "yard" ? "Smelt ore" : "Go to the Shipyard", href: inYard("smelter") },
    };
  }
  return {
    title: isFirst ? "Mine some ore for your first ships" : "Mine more ore for a few more ships",
    detail: `Ore is smelted into alloy, and alloy builds ships. You need ${alloyNeeded} alloy to match the smallest raid.`,
    action: { label: "Go to the Mining Rig", href: "/primaris/mining-rig" },
  };
}

/** The one thing a player who has not won a raid should do next. */
export function nextStep(state: FleetState, page: FleetPage): NextStep {
  const ready = tonsOf(state.hangar);
  if (ready >= SMALLEST.tons) {
    if (state.raidsLeft === 0) {
      return {
        current: 1, readyAt: null,
        title: "No raids left today",
        detail: "New raids come at midnight Hong Kong time. Build more ships while you wait.",
        action: { label: "Build more ships", href: page === "yard" ? "#order" : SHIPYARD },
      };
    }
    return {
      current: 1, readyAt: null,
      title: "Win your first pirate raid",
      detail: `You have ${formatTons(ready)} ready. The ${SMALLEST.name.toLowerCase()} is the smallest target, with ${formatTons(SMALLEST.tons)}. Send more than that if you can.`,
      action: { label: "Plan your first raid", href: page === "war" ? "#raids" : "/war#raids" },
    };
  }
  const [firstOrder] = [...state.orders].sort((a, b) => Date.parse(a.completesAt) - Date.parse(b.completesAt));
  if (firstOrder) {
    return {
      current: 0, readyAt: firstOrder.completesAt,
      title: "Your ships are being built",
      detail: "When they are done, take them on a pirate raid.",
      action: { label: "See the build queue", href: page === "yard" ? "#queue" : `${SHIPYARD}#queue` },
    };
  }
  return { current: 0, readyAt: null, ...buildStep(state, page) };
}
