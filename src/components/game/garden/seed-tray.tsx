"use client";

import { useEffect, useRef } from "react";
import { COMMON_CROPS, CROPS, PREMIUM_CROPS, PROPERTIES } from "@/lib/hydroponics/config";
import type { PlotState } from "@/lib/hydroponics/types";
import { formatWait } from "@/lib/garden/growth";
import { plantingForecast, topTier, type GardenView } from "@/lib/garden/predict";
import { CropPicture } from "./crop-picture";
import { money } from "./sheet";
import { useReturnFocus } from "./use-return-focus";

interface SeedTrayProps {
  view: GardenView;
  plot: PlotState;
  now: number;
  pictures: Readonly<Record<string, string>>;
  onPick: (cropId: string) => void;
  onClose: () => void;
}

/** The bed type that gives this crop better odds in the engine. */
function isHappyHere(cropId: string, plot: PlotState): boolean {
  return plot.plotType === "indoor" ? PREMIUM_CROPS.has(cropId) : COMMON_CROPS.has(cropId);
}

export function SeedTray({ view, plot, now, pictures, onPick, onClose }: SeedTrayProps) {
  const tray = useRef<HTMLElement>(null);
  useReturnFocus();
  useEffect(() => { tray.current?.querySelector("button")?.focus({ preventScroll: true }); }, []);
  const tier = topTier(view.state);
  const open = CROPS.filter((c) => c.unlockTier <= tier);
  const next = CROPS.find((c) => c.unlockTier > tier);
  const nextDome = next && PROPERTIES.find((p) => p.tier === next.unlockTier);
  return (
    <section
      ref={tray}
      aria-label="Choose a seed"
      className="garden-tray pointer-events-auto absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex justify-center px-2"
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
    >
      <ul className="flex max-w-full gap-2 overflow-x-auto rounded-[24px] bg-[#0d2f33]/80 p-2 shadow-[0_14px_40px_rgba(3,16,20,0.5)] [scrollbar-width:none]">
        {open.map((crop) => {
          const plan = plantingForecast(view.state, plot, crop.id, now);
          if (!plan) return null;
          const isShort = view.credits < plan.seedCost;
          return (
            <li key={crop.name} className="shrink-0">
              <button
                type="button"
                onClick={() => onPick(crop.id)}
                aria-label={`Plant ${crop.name}. ${money(plan.seedCost)} credits, ${formatWait(plan.growthMs)} to grow, gives ${plan.yieldAmount}.`}
                className={`group flex w-[118px] flex-col items-center rounded-[18px] bg-[#fdf6e6] px-2 pb-2.5 pt-1 text-[#1f3b33] transition-transform hover:-translate-y-1 active:scale-95 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd27a] ${isShort ? "opacity-60" : ""}`}
              >
                <CropPicture cropId={crop.id} pictures={pictures} size={72} />
                <span className="text-sm font-bold leading-tight">{crop.name}</span>
                <span className="mt-1 text-xs text-[#4b665b]">{formatWait(plan.growthMs)}, gives {plan.yieldAmount}</span>
                <span className={`mt-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${isShort ? "bg-[#f3d2c6] text-[#8a2c1c]" : "bg-[#f6d98f] text-[#4a3409]"}`}>{money(plan.seedCost)} credits</span>
                {isHappyHere(crop.id, plot) && open.length > 1 && <span className="mt-1 text-[11px] font-semibold text-[#1e6b52]">Better quality here</span>}
              </button>
            </li>
          );
        })}
        {next && nextDome && (
          <li className="flex w-[104px] shrink-0 flex-col items-center justify-center rounded-[18px] bg-white/10 px-2 text-center text-[#d8efe6]">
            <CropPicture cropId={next.id} pictures={pictures} size={60} isShadow />
            <span className="text-xs leading-snug">{next.name} comes with the {nextDome.name}</span>
          </li>
        )}
      </ul>
    </section>
  );
}
