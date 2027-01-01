"use client";

import Link from "next/link";
import { FirstSteps } from "@/components/game/fleet/first-steps";
import { FleetGate } from "@/components/game/fleet/fleet-gate";
import { OrderDesk } from "@/components/game/fleet/order-desk";
import { useFleet } from "@/components/game/fleet/use-fleet";
import { BuildQueue, HangarPanel, SmeltPanel } from "@/components/game/fleet/yard-panels";
import { actionButtonClass } from "@/components/ui/action-button";

export function ShipyardClient() {
  const link = useFleet();
  return (
    <FleetGate link={link} place="The Shipyard">
      {(state) => (
        <div className="space-y-4">
          <FirstSteps state={state} page="yard" />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
            <div className="space-y-4 lg:order-2">
              <SmeltPanel state={state} send={link.send} />
            </div>
            <div className="space-y-4 lg:order-1 lg:row-span-2">
              <OrderDesk state={state} send={link.send} />
              <BuildQueue state={state} />
            </div>
            <div className="space-y-4 lg:order-3">
              <HangarPanel state={state} />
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
