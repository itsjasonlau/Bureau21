import { EconomyError } from "@/lib/economy";
import { HOLDINGS, LAND, YARD, type HoldingSpec } from "@/lib/fleet/config";
import { dockTonsAt } from "@/lib/fleet/rules";
import type { HoldingKind } from "@/lib/fleet/types";

export const PIRATES = "Pirates";

const SPECS = new Map(HOLDINGS.map((spec) => [spec.key, spec]));

export function holdingSpec(key: string): HoldingSpec {
  const spec = SPECS.get(key);
  if (!spec) throw new EconomyError("There is no such holding.", 404);
  return spec;
}

export interface Perks {
  dockMax: number;
  creditsPerAlloy: number;
  travelMs: number;
}

/** What a pilot's land and dock give them. Each dock adds space; one relay or refinery is enough. */
export function perksOf(ownedKeys: readonly string[], dockLevel: number): Perks {
  const count = (kind: HoldingKind) => ownedKeys.filter((key) => SPECS.get(key)?.kind === kind).length;
  return {
    dockMax: dockTonsAt(dockLevel) + count("dock") * YARD.DOCK_BONUS_TONS,
    creditsPerAlloy: count("refinery") > 0 ? YARD.REFINERY_CREDITS_PER_ALLOY : YARD.CREDITS_PER_ALLOY,
    travelMs: count("relay") > 0 ? LAND.RELAY_TRAVEL_MS : LAND.TRAVEL_MS,
  };
}
