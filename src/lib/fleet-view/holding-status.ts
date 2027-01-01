import type { FleetState, FleetView, HoldingView, IncomingView } from "@/lib/fleet/types";
import { formatHour, formatTons } from "@/lib/fleet-view/format";

export type HolderKind = "you" | "pirates" | "pilot" | "empty";

export interface HoldingStatus {
  holder: HolderKind;
  holderLabel: string;
  /** Pirate strength, or the hour battles happen here. */
  detail: string;
  isSafe: boolean;
  /** Soonest battle first. */
  attacks: IncomingView[];
  /** The viewer's fleets heading here or laying siege. */
  yourAttacks: FleetView[];
}

function holderOf(holding: HoldingView): Pick<HoldingStatus, "holder" | "holderLabel" | "detail"> {
  if (holding.owner) {
    return {
      holder: holding.owner.isYou ? "you" : "pilot",
      holderLabel: holding.owner.isYou ? "Yours" : holding.owner.name,
      detail: `Battles ${formatHour(holding.defenceHour)} HKT`,
    };
  }
  if (holding.pirateTons === null) return { holder: "empty", holderLabel: "Nobody", detail: "No owner" };
  return { holder: "pirates", holderLabel: "Pirates", detail: formatTons(holding.pirateTons) };
}

export function holdingStatus(holding: HoldingView, state: FleetState, nowMs: number): HoldingStatus {
  return {
    ...holderOf(holding),
    isSafe: holding.protectedUntil !== null && Date.parse(holding.protectedUntil) > nowMs,
    attacks: state.incoming
      .filter((attack) => attack.holdingKey === holding.key)
      .sort((a, b) => Date.parse(a.battleAt) - Date.parse(b.battleAt)),
    yourAttacks: state.fleets.filter(
      (fleet) => fleet.holdingKey === holding.key && fleet.purpose === "attack" && fleet.status !== "returning",
    ),
  };
}

/** How far a moving fleet is from the station, 0 to 1, or null when it is not moving. */
export function fleetDistance(fleet: FleetView, travelSeconds: number, nowMs: number): number | null {
  const due = fleet.status === "travelling" ? fleet.arrivesAt : fleet.status === "returning" ? fleet.returnsAt : null;
  if (!due || travelSeconds <= 0) return null;
  const left = Math.min(1, Math.max(0, (Date.parse(due) - nowMs) / (travelSeconds * 1000)));
  return fleet.status === "travelling" ? 1 - left : left;
}
