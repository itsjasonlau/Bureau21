"use client";

import Link from "next/link";
import { BuildQueue } from "@/components/game/fleet/build-queue";
import { DockPanel } from "@/components/game/fleet/dock-panel";
import { FirstSteps } from "@/components/game/fleet/first-steps";
import { FleetGate } from "@/components/game/fleet/fleet-gate";
import { OrderDesk } from "@/components/game/fleet/order-desk";
import { useFleet } from "@/components/game/fleet/use-fleet";
import { HangarPanel, SmeltPanel } from "@/components/game/fleet/yard-panels";
import { actionButtonClass } from "@/components/ui/action-button";

export function ShipyardClient() {
  const link = useFleet();
  return (
    <FleetGate link={link} place="The Shipyard">
      {(state) => (
        <div className="space-y-5">
          <FirstSteps state={state} page="yard" />
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-5">
              <OrderDesk state={state} send={link.send} />
              <BuildQueue state={state} />
            </div>
            <div className="space-y-6">
              <SmeltPanel state={state} send={link.send} />
              <HangarPanel state={state} />
              <DockPanel state={state} send={link.send} />
              <Link href="/war" className={actionButtonClass({ block: true })}>
                Open Fleet Command
              </Link>
            </div>
          </div>
        </div>
      )}
    </FleetGate>
  );
}
