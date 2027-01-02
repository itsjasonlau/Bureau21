"use client";

import { useState } from "react";
import { FirstSteps } from "@/components/game/fleet/first-steps";
import { FLEET_GRID } from "@/components/game/fleet/fleet-grid";
import { FleetGate } from "@/components/game/fleet/fleet-gate";
import { FleetsOut } from "@/components/game/fleet/fleets-out";
import { HoldingPanel } from "@/components/game/fleet/holding-panel";
import { IncomingAlert } from "@/components/game/fleet/incoming";
import { Raids } from "@/components/game/fleet/raids";
import { ReportDialog } from "@/components/game/fleet/report-dialog";
import { ReportList } from "@/components/game/fleet/report-list";
import { SectorMap } from "@/components/game/fleet/sector-map";
import { useFleet, type FleetLink } from "@/components/game/fleet/use-fleet";
import type { BattleReportView, FleetState } from "@/lib/fleet/types";
import { isBeforeFirstRaid } from "@/lib/fleet-view/first-steps";

function WarSummary({ state }: { state: FleetState }) {
  const held = state.holdings.filter((holding) => holding.owner?.isYou).length;
  const unseen = state.reports.filter((report) => !report.seen).length;
  return (
    <p className="fleet-label flex min-h-[52px] flex-wrap items-center gap-x-5 px-4 text-[13px] text-ink-muted">
      <span>
        You hold <span className="text-lg font-semibold tabular-nums text-ink">{held}</span> of {state.holdingLimit} places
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

/** On a small screen the two columns become one: map, place, fleets, raids, reports. */
const WAR_COLUMN = "contents xl:block xl:min-w-0 xl:space-y-5";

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
    <div className="space-y-5">
      <FirstSteps state={state} />
      <IncomingAlert attacks={state.incoming} holdings={state.holdings} onDefend={select} />
      <div className={FLEET_GRID}>
        <div className={`${WAR_COLUMN} max-xl:[&>*:last-child]:order-1`}>
          <div>
            <SectorMap state={state} selectedKey={selection.key} onSelect={select}>
              {isBeforeFirstRaid(state) ? null : <WarSummary state={state} />}
            </SectorMap>
          </div>
          <Raids state={state} send={send} onBattle={showReport} />
        </div>
        <div className={`${WAR_COLUMN} max-xl:[&>*:last-child]:order-2`}>
          <div>
            <HoldingPanel key={selection.key ?? "none"} state={state} holding={selected} visit={selection.visit} send={send} onSelect={select} />
          </div>
          <FleetsOut state={state} send={send} />
          <ReportList reports={state.reports} onOpen={showReport} />
        </div>
      </div>
      {openReport ? <ReportDialog key={openReport.id} report={openReport} onClose={() => setOpenReport(null)} /> : null}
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
