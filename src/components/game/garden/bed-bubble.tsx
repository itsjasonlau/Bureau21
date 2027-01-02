"use client";

import { PLOT_TYPE_MODS, QUALITY_TIERS } from "@/lib/hydroponics/config";
import { cropDisplayName } from "@/lib/hydroponics/display";
import type { PlotState } from "@/lib/hydroponics/types";
import { formatWait, growthProgress, msLeft, stageName } from "@/lib/garden/growth";
import type { LabelNodes } from "./labels";

/** What a growing plant is up to. */
export function BedBubble({ plot, now, nodes }: { plot: PlotState; now: number; nodes: LabelNodes }) {
  const progress = growthProgress(plot, now);
  const quality = QUALITY_TIERS.find((q) => q.tier === plot.qualityTier)?.name;
  return (
    <div
      ref={(node) => { if (node) nodes.set("bed", node); else nodes.delete("bed"); }}
      data-plot={plot.id} role="status" style={{ visibility: "hidden" }}
      className="pointer-events-none absolute left-0 top-0 z-[6] w-48 rounded-2xl bg-[#fdf6e6] px-3.5 py-2.5 text-[#1f3b33] shadow-[0_10px_26px_rgba(4,20,24,0.4)]"
    >
      <p className="font-bold leading-tight">{cropDisplayName(plot.cropId ?? "")}</p>
      <p className="text-xs text-[#4b665b]">{stageName(progress)}, {formatWait(msLeft(plot, now))} left</p>
      <div className="my-1.5 h-2 overflow-hidden rounded-full bg-[#e5d8b6]"><div className="h-full origin-left rounded-full bg-[#3fa66f]" style={{ transform: `scaleX(${progress})` }} /></div>
      <p className="text-xs">{quality ? `${quality} quality, ` : ""}{plot.yieldAmount} to pick{plot.plotType === "outdoor" ? `, sunlit bed` : `, lamp bed`}</p>
      <span className="sr-only">{Math.round((PLOT_TYPE_MODS[plot.plotType].growthMult - 1) * 100)}% change in growing time from the bed type</span>
    </div>
  );
}
