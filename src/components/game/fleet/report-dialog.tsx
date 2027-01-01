"use client";

import { useState } from "react";
import { useMotionPreference } from "@/components/auth/use-motion-preference";
import { BattleReplay } from "@/components/game/fleet/battle-replay";
import { BattleReport } from "@/components/game/fleet/battle-report";
import { FleetDialog } from "@/components/game/fleet/fleet-dialog";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { ActionButton } from "@/components/ui/action-button";
import type { BattleReportView } from "@/lib/fleet/types";
import { formatMoment } from "@/lib/fleet-view/format";
import { summarizeReport } from "@/lib/fleet-view/report";

/** A battle report: the fight first, then the summary. Less motion asked for means the summary straight away. */
export function ReportDialog({ report, onClose }: { report: BattleReportView; onClose: () => void }) {
  const nowMs = useServerNow();
  const isStill = useMotionPreference();
  const [summary] = useState(() => summarizeReport(report));
  const { won, headline, fought, them } = summary;
  const hasReplay = fought && !isStill;
  const [isPlayed, setIsPlayed] = useState(false);
  const isOver = !hasReplay || isPlayed;
  const result = fought ? (won ? "You won" : "You lost") : "No fight";
  const where = report.kind === "raid" ? ` against the ${report.place.toLowerCase()}` : ` at ${report.place}`;
  const when = formatMoment(Date.parse(report.happenedAt), nowMs);

  return (
    <FleetDialog title={isOver ? headline : report.place} onClose={onClose} focusAfter="reports-title" isWide={fought} startAtTitle={!hasReplay}>
      <p className="mt-1 text-[13px] text-ink-muted">
        <span className={isOver ? `font-semibold ${won ? "text-success" : "text-danger"}` : "sr-only"}>{result}</span>
        <span className={isOver ? undefined : "sr-only"}>{where}, </span>
        {when}
      </p>
      {hasReplay ? (
        <div className="-mx-4 mt-3 sm:-mx-6">
          <BattleReplay summary={summary} enemyName={report.kind === "raid" ? report.place : them.name} onOver={setIsPlayed} />
        </div>
      ) : null}
      {isOver ? <BattleReport report={report} /> : null}
      <ActionButton block className="mt-5" onClick={onClose}>
        Close
      </ActionButton>
    </FleetDialog>
  );
}
