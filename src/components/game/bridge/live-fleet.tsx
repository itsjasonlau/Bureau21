"use client";

import type { ReactNode } from "react";
import { useFleet } from "@/components/game/fleet/use-fleet";
import type { BridgeFleet } from "@/lib/bridge/load-fleet";
import type { FleetState } from "@/lib/fleet/types";

type Render = (state: FleetState | null, hasFleet: boolean) => ReactNode;

function Following({ first, children }: { first: FleetState | null; children: Render }) {
  const { snapshot } = useFleet();
  if (snapshot.phase === "ready") return children(snapshot.state, true);
  if (snapshot.phase === "closed") return children(null, false);
  return children(first, true);
}

/**
 * Follows the fleet API for pilots who have a fleet, starting from what the page
 * loaded. Anyone else makes no fleet request at all. A failed request changes nothing.
 */
export function LiveFleet({ fleet, children }: { fleet: BridgeFleet | null; children: Render }) {
  if (!fleet) return children(null, false);
  if (!fleet.hasFleet) return children(fleet.state, false);
  return <Following first={fleet.state}>{children}</Following>;
}
