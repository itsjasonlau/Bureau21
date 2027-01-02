"use client";

import { BuildQueue } from "@/components/game/fleet/build-queue";
import { DockPanel } from "@/components/game/fleet/dock-panel";
import { FLEET_GRID } from "@/components/game/fleet/fleet-grid";
import { FleetGate } from "@/components/game/fleet/fleet-gate";
import { OrderDesk } from "@/components/game/fleet/order-desk";
import { useFleet } from "@/components/game/fleet/use-fleet";
import { YardFirstStep } from "@/components/game/fleet/yard-first-step";
import { HangarPanel, SmeltPanel } from "@/components/game/fleet/yard-panels";

export function ShipyardClient() {
  const link = useFleet();
  return (
    <FleetGate link={link} place="The Shipyard">
      {(state) => (
        <div className="space-y-5">
          <YardFirstStep state={state} />
          <div className={FLEET_GRID}>
            <div className="space-y-5">
              <OrderDesk state={state} send={link.send} />
              <BuildQueue state={state} />
            </div>
            <div className="space-y-5">
              <SmeltPanel state={state} send={link.send} />
              <HangarPanel state={state} />
              <DockPanel state={state} send={link.send} />
            </div>
          </div>
        </div>
      )}
    </FleetGate>
  );
}
