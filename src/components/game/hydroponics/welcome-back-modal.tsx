"use client";

import { FleetDialog } from "@/components/game/fleet/fleet-dialog";
import { countOf, whole } from "@/components/game/sheet/amount";
import { Facts, type Fact } from "@/components/game/sheet/sheet-parts";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { formatWait } from "@/lib/garden/growth";
import { BASE_OFFLINE_CAP_HOURS } from "@/lib/hydroponics/config";
import { cropDisplayName } from "@/lib/hydroponics/display";
import type { OfflineReport } from "@/lib/hydroponics/engine";

const HOUR_MS = 3_600_000;

/** False when nothing changed while the pilot was away, so there is nothing to hand over. */
export function hasAwayNews(report: OfflineReport): boolean {
  return report.ripeWaiting > 0 || report.autoHarvests > 0 || report.wagesDeducted > 0 || report.restingStaff.length > 0;
}

function awayRows(report: OfflineReport): Fact[] {
  // The server stops counting after a day, so a longer time is not known.
  const time = report.elapsedHours >= BASE_OFFLINE_CAP_HOURS ? "A day or more" : formatWait(report.elapsedHours * HOUR_MS);
  return [
    { label: "Time away", value: time },
    ...Object.entries(report.cropsSummary).map(([cropId, amount]) => ({ label: `${cropDisplayName(cropId)} picked by your staff`, value: whole(amount) })),
    ...(report.autoReplants > 0 ? [{ label: "Plots planted again", value: whole(report.autoReplants) }] : []),
    ...(report.rpEarned > 0 ? [{ label: "Research points", value: `+${whole(report.rpEarned)}` }] : []),
    ...(report.wagesDeducted > 0 ? [{ label: "Wages paid, in credits", value: whole(report.wagesDeducted) }] : []),
  ];
}

export function WelcomeBackModal({ report, onClose }: { report: OfflineReport; onClose: () => void }) {
  const { ripeWaiting, restingStaff } = report;
  return (
    <FleetDialog title="Welcome back" onClose={onClose} focusAfter="farm-plots-title">
      <div className="mt-4">
        <Paper form="Form 64" subject="Farm report">
          <p className="pb-4 text-[20px] font-semibold leading-tight">{ripeWaiting > 0 ? `${countOf(ripeWaiting, "plot")} ready to harvest` : "Here is what your staff did"}</p>
          <Facts rows={awayRows(report)} />
          {restingStaff.length > 0 ? <p className="mt-3 text-[14px]">{restingStaff.join(", ")} did not work, because you could not pay the wages. You owe nothing. They start again when you can pay.</p> : null}
          <ActionButton variant="primary" block className="mt-4" onClick={onClose}>Go to your plots</ActionButton>
        </Paper>
      </div>
    </FleetDialog>
  );
}
