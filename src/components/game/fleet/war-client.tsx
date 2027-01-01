"use client";

import { useState } from "react";
import { FirstSteps } from "@/components/game/fleet/first-steps";
import { FleetGate } from "@/components/game/fleet/fleet-gate";
import { FleetsOut } from "@/components/game/fleet/fleets-out";
import { HoldingPanel } from "@/components/game/fleet/holding-panel";
import { IncomingAlert } from "@/components/game/fleet/incoming";
import { Raids } from "@/components/game/fleet/raids";
import { ReportDialog, ReportList } from "@/components/game/fleet/report-list";
import { SectorMap } from "@/components/game/fleet/sector-map";
import { useFleet, type FleetLink } from "@/components/game/fleet/use-fleet";
import type { BattleReportView, FleetState } from "@/lib/fleet/types";
import { isBeforeFirstRaid } from "@/lib/fleet-view/first-steps";

function WarSummary({ state }: { state: FleetState }) {
  const held = state.holdings.filter((holding) => holding.owner?.isYou).length;
  const unseen = state.reports.filter((report) => !report.seen).length;
  return (
    <p className="flex flex-wrap items-center gap-x-5 text-[13px] text-ink-muted">
      <span>
        You hold <span className="font-semibold tabular-nums text-ink">{held}</span> of {state.holdingLimit} places
      </span>
      {unseen > 0 ? (
        <a
          href="#reports"
          className="inline-flex min-h-[44px] items-center font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {unseen} new battle {unseen === 1 ? "report" : "reports"}
        </a>
      ) : null}
    </p>
  );
}

function WarRoom({ state, send }: { state: FleetState; send: FleetLink["send"] }) {
  const [selection, setSelection] = useState<{ key: string | null; visit: number }>({ key: null, visit: 0 });
  const [openReport, setOpenReport] = useState<BattleReportView | null>(null);
  const selected = state.holdings.find((holding) => holding.key === selection.key) ?? null;
  const select = (key: string) => setSelection(({ visit }) => ({ key, visit: visit + 1 }));

  function showReport(report: BattleReportView) {
    setOpenReport(report);
    if (!report.seen) void send("report-seen", { battleId: report.id });
  }

  return (
    <div className="space-y-4">
      <FirstSteps state={state} page="war" />
      {isBeforeFirstRaid(state) ? null : <WarSummary state={state} />}
      <IncomingAlert attacks={state.incoming} holdings={state.holdings} onDefend={select} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]">
        <SectorMap state={state} selectedKey={selection.key} onSelect={select} />
        <div className="space-y-4 lg:row-span-2">
          <HoldingPanel key={selection.key ?? "none"} state={state} holding={selected} visit={selection.visit} send={send} />
          <FleetsOut state={state} send={send} />
        </div>
        <div className="space-y-4">
          <Raids state={state} send={send} onBattle={showReport} />
          <ReportList reports={state.reports} onOpen={showReport} />
        </div>
      </div>
      {openReport ? <ReportDialog report={openReport} onClose={() => setOpenReport(null)} /> : null}
    </div>
  );
}

export function WarClient() {
  const link = useFleet();
  return (
    <FleetGate link={link} place="Fleet Command">
      {(state) => <WarRoom state={state} send={link.send} />}
    </FleetGate>
  );
}
