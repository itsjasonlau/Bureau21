"use client";

import type { ReactNode } from "react";
import { BridgeClock, useTicker } from "@/components/game/bridge/clock";
import { DailyContracts } from "@/components/game/bridge/daily-contracts";
import { FleetGlance } from "@/components/game/bridge/fleet-glance";
import { LiveFleet } from "@/components/game/bridge/live-fleet";
import { NextActionPanel } from "@/components/game/bridge/next-action-panel";
import { PathPanel } from "@/components/game/bridge/path-panel";
import { PilotConsole } from "@/components/game/bridge/pilot-console";
import { useConsole } from "@/components/game/bridge/use-console";
import { MINING_BALANCE } from "@/lib/balance";
import type { BridgeFleet } from "@/lib/bridge/load-fleet";
import { chooseNextAction } from "@/lib/bridge/next-action";
import { fleetPathSteps } from "@/lib/bridge/path";
import { liveMeans, motivationReadyAt, type PilotRow } from "@/lib/bridge/pilot-facts";
import type { DailyContractView } from "@/lib/daily-contracts";
import { firstSessionSteps } from "@/lib/first-session";
import type { FleetState } from "@/lib/fleet/types";

export interface ActivityCounts {
  gymLogCount: number;
  completedMissionCount: number;
  battleLogCount: number;
}

interface BridgeProps {
  pilot: PilotRow;
  counts: ActivityCounts;
  contracts: DailyContractView[];
  fleet: BridgeFleet | null;
  /** Server time when the page was made. */
  startMs: number;
  header: ReactNode;
  pilotCard: ReactNode;
  garden: ReactNode;
  /** Calmer parts of the page, under everything there is to do. */
  below: ReactNode;
}

const toDate = (moment: Date | string | null) => (moment === null ? null : new Date(moment));

function checklist(pilot: PilotRow, counts: ActivityCounts) {
  return firstSessionSteps({
    ...counts,
    level: pilot.level,
    unspentPoints: pilot.unspentPoints,
    lastOutpostClaim: toDate(pilot.lastOutpostClaim),
    lastGymAt: toDate(pilot.lastGymAt),
    lastSimTrainAt: toDate(pilot.lastSimTrainAt),
  });
}

/** The page that says what matters now. It owns the live pilot and fleet, so every part agrees. */
export function Bridge({ pilot: firstPilot, counts, contracts: firstContracts, fleet, startMs, header, pilotCard, garden, below }: BridgeProps) {
  const game = useConsole(firstContracts);
  const nowMs = useTicker({ startMs, offsetMs: game.offsetMs });
  const pilot = game.data.state ?? firstPilot;
  const contracts = game.data.dailyContracts;

  const doneHere =
    game.data.missions.filter((mission) => mission.completed).length +
    contracts.filter((contract) => contract.status === "claimed").length;
  const steps = checklist(pilot, { ...counts, completedMissionCount: Math.max(counts.completedMissionCount, doneHere) });

  function claimById(id: string) {
    const contract = contracts.find((c) => c.id === id);
    if (contract) void game.claim(contract);
  }

  function desk(loaded: FleetState | null, hasFleet: boolean) {
    const state = loaded && !hasFleet ? { ...loaded, ore: pilot.ore } : loaded;
    const next = chooseNextAction({
      steps,
      contracts,
      means: liveMeans(pilot, nowMs),
      level: pilot.level,
      canMineAt: motivationReadyAt(pilot, MINING_BALANCE.MOTIVATION_COST),
      unspentPoints: pilot.unspentPoints,
      fleet: state,
      nowMs,
    });
    const groups = [{ name: "Enrollment", steps }, ...(state ? [{ name: "First fleet", steps: fleetPathSteps(state) }] : [])];
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <NextActionPanel next={next} busy={game.busy} onClaim={claimById}>
            <PathPanel groups={groups} current={next.step} />
          </NextActionPanel>
          <div className="lg:hidden">{pilotCard}</div>
          <DailyContracts
            contracts={contracts}
            pilot={pilot}
            busy={game.busy}
            claimedAbove={next.claimId}
            onClaim={(contract) => void game.claim(contract)}
            onRetry={() => void game.refresh()}
          />
          <PilotConsole game={game} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="max-lg:hidden">{pilotCard}</div>
          {state && hasFleet ? <FleetGlance state={state} /> : null}
          {garden}
        </div>
      </div>
    );
  }

  return (
    <BridgeClock startMs={startMs} offsetMs={game.offsetMs}>
      <div className="mb-3">{header}</div>
      <LiveFleet fleet={fleet}>{desk}</LiveFleet>
      <div className="mt-4 space-y-4">{below}</div>
    </BridgeClock>
  );
}
