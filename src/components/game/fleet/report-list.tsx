"use client";

import { BattleReport } from "@/components/game/fleet/battle-report";
import { FleetDialog } from "@/components/game/fleet/fleet-dialog";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { ActionButton } from "@/components/ui/action-button";
import type { BattleReportView } from "@/lib/fleet/types";
import { formatMoment, formatTons } from "@/lib/fleet-view/format";
import { summarizeReport } from "@/lib/fleet-view/report";

function ReportRow({ report, onOpen }: { report: BattleReportView; onOpen: () => void }) {
  const nowMs = useServerNow();
  const { won, headline, you, them, fought } = summarizeReport(report);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="grid min-h-[56px] w-full grid-cols-[3.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto] sm:items-center py-3 text-left transition-colors hover:bg-accent/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span
          className={`rounded-chip border px-1.5 py-1 text-center text-[12px] font-semibold ${
            won ? "border-success/50 text-success" : "border-danger/50 text-danger"
          }`}
        >
          {won ? "Won" : "Lost"}
        </span>
        <span className="min-w-0">
          <span className="block break-words text-sm font-semibold text-ink">
            {headline}
            {report.seen ? null : <span className="ml-2 text-[12px] font-semibold text-accent">New</span>}
          </span>
          <span className="block text-[12px] text-ink-muted">
            {report.kind === "raid" ? report.place : them.name}, {formatMoment(Date.parse(report.happenedAt), nowMs)}
          </span>
        </span>
        <span className="col-start-2 text-[12px] tabular-nums leading-relaxed text-ink sm:col-start-3 sm:text-right">
          {fought ? (
            <>
              <span className="sm:block">You lost {formatTons(you.tonsLost)}. </span>
              <span className="sm:block">They lost {formatTons(them.tonsLost)}.</span>
            </>
          ) : (
            "No fight"
          )}
        </span>
      </button>
    </li>
  );
}

export function ReportList({ reports, onOpen }: { reports: BattleReportView[]; onOpen: (report: BattleReportView) => void }) {
  return (
    <section id="reports" aria-labelledby="reports-title" className="ui-panel scroll-mt-28 p-4 sm:p-5">
      <h2 id="reports-title" tabIndex={-1} className="mb-1 outline-none font-display text-sm uppercase tracking-[0.06em]">
        Battle reports
      </h2>
      {reports.length === 0 ? (
        <p className="mt-2 text-[13px] text-ink-muted">No battles yet. Each one leaves a report here with both sides&apos; losses.</p>
      ) : (
        <ul className="divide-y divide-edge">
          {reports.map((report) => (
            <ReportRow key={report.id} report={report} onOpen={() => onOpen(report)} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function ReportDialog({ report, onClose }: { report: BattleReportView; onClose: () => void }) {
  const nowMs = useServerNow();
  const { won, headline, fought } = summarizeReport(report);
  return (
    <FleetDialog title={headline} onClose={onClose} focusAfter="reports-title">
      <p className="mt-1 text-[13px] text-ink-muted">
        <span className={`font-semibold ${won ? "text-success" : "text-danger"}`}>
          {fought ? (won ? "You won" : "You lost") : "No fight"}
        </span>
        {report.kind === "raid" ? ` against the ${report.place.toLowerCase()}` : ` at ${report.place}`}, {formatMoment(Date.parse(report.happenedAt), nowMs)}
      </p>
      <BattleReport report={report} />
      <ActionButton block className="mt-5" onClick={onClose}>
        Close
      </ActionButton>
    </FleetDialog>
  );
}
