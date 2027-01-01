import { ownLand } from "@/lib/bridge/path";
import { HOLDINGS, PIRATE_ATTACK } from "@/lib/fleet/config";
import { isEmpty, pirateAttackTons, tonsOf } from "@/lib/fleet/rules";
import type { FleetState, HoldingView, IncomingView } from "@/lib/fleet/types";

export const soonestAttacks = (state: FleetState): IncomingView[] =>
  [...state.incoming].sort((a, b) => Date.parse(a.battleAt) - Date.parse(b.battleAt));

export const placeName = (state: FleetState, key: string): string =>
  state.holdings.find((holding) => holding.key === key)?.name ?? "your land";

/** Own land with no ships on it and none on the way. */
export function unguardedLand(state: FleetState): HoldingView[] {
  const isCovered = (key: string) =>
    state.fleets.some((fleet) => fleet.holdingKey === key && fleet.purpose === "garrison" && fleet.status !== "returning");
  return ownLand(state).filter((holding) => (!holding.garrison || isEmpty(holding.garrison)) && !isCovered(holding.key));
}

/** What pirates will find at `attackAt`: the garrison, and reinforcements that land by then. */
function guardTonsAt(state: FleetState, holding: HoldingView, attackAt: number): number {
  const landing = state.fleets.filter(
    (fleet) => fleet.holdingKey === holding.key && fleet.purpose === "garrison" && fleet.status === "travelling"
      && fleet.arrivesAt !== null && Date.parse(fleet.arrivesAt) <= attackAt,
  );
  return landing.reduce((sum, fleet) => sum + fleet.tons, holding.garrison ? tonsOf(holding.garrison) : 0);
}

export interface PirateThreat {
  holding: HoldingView;
  attackAt: number;
  guardTons: number;
  pirateTons: number;
  /** Tons to add so that pirates bring no more than their usual share of the garrison. */
  shortTons: number;
}

/** Land where the guards will not outnumber the pirates, soonest first. */
export function weakLand(state: FleetState): PirateThreat[] {
  return ownLand(state)
    .flatMap((holding) => {
      const spec = HOLDINGS.find(({ key }) => key === holding.key);
      if (!spec || !holding.nextPirateAttackAt) return [];
      const attackAt = Date.parse(holding.nextPirateAttackAt);
      const guardTons = guardTonsAt(state, holding, attackAt);
      const enough = Math.ceil((spec.pirateTons * PIRATE_ATTACK.LAND_SHARE) / PIRATE_ATTACK.GARRISON_SHARE);
      const pirateTons = pirateAttackTons(guardTons, spec.pirateTons);
      return guardTons > pirateTons ? [] : [{ holding, attackAt, guardTons, pirateTons, shortTons: enough - guardTons }];
    })
    .sort((a, b) => a.attackAt - b.attackAt);
}
