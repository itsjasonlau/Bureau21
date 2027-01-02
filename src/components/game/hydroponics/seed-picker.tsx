"use client";

import { FleetDialog } from "@/components/game/fleet/fleet-dialog";
import { countOf, whole } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { formatWait } from "@/lib/garden/growth";
import { plantingForecast } from "@/lib/garden/predict";
import { COMMON_CROPS, CROPS, PREMIUM_CROPS, PROPERTIES } from "@/lib/hydroponics/config";
import type { HydroponicsGameState, PlotState } from "@/lib/hydroponics/types";
import { CropArt } from "./crop-art";

interface SeedPickerProps {
  plot: PlotState;
  title: string;
  state: HydroponicsGameState;
  credits: number;
  now: number;
  unlockedCrops: readonly string[];
  onPick: (cropId: string) => void;
  onClose: () => void;
}

/** The engine gives some crops better grades indoors and others outdoors. */
const isHappyHere = (cropId: string, plot: PlotState) => (plot.plotType === "indoor" ? PREMIUM_CROPS : COMMON_CROPS).has(cropId);

export function SeedPicker({ plot, title, state, credits, now, unlockedCrops, onPick, onClose }: SeedPickerProps) {
  const open = CROPS.filter((crop) => unlockedCrops.includes(crop.id));
  const next = CROPS.find((crop) => !unlockedCrops.includes(crop.id));
  const nextPlace = next ? PROPERTIES.find((place) => place.tier === next.unlockTier) : undefined;

  return (
    <FleetDialog title={title} onClose={onClose} focusAfter="farm-plots-title">
      <p className="mt-1 text-[14px] text-ink-muted">You have {whole(credits)} credits.</p>
      <ul className="mt-2 divide-y divide-edge">
        {open.map((crop) => {
          const plan = plantingForecast(state, plot, crop.id, now);
          if (!plan) return null;
          const canPay = credits >= plan.seedCost;
          return (
            <li key={crop.name} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
              <CropArt cropId={crop.id} size={64} />
              <div className="min-w-0 flex-1">
                <h3 className="text-[18px] font-semibold text-ink">{crop.name}</h3>
                <p className="text-[14px] text-ink-muted">Ready in {formatWait(plan.growthMs)}. Gives {whole(plan.yieldAmount)}.{isHappyHere(crop.id, plot) ? " Better grades in this plot." : ""}</p>
              </div>
              <ActionButton variant="primary" className="w-full sm:w-44" onClick={() => onPick(crop.id)} disabled={!canPay} aria-label={canPay ? `Plant ${crop.name} for ${countOf(plan.seedCost, "credit")}` : `${crop.name} seeds need ${countOf(plan.seedCost, "credit")}`}>
                {canPay ? `Plant for ${whole(plan.seedCost)}` : `Needs ${whole(plan.seedCost)} credits`}
              </ActionButton>
            </li>
          );
        })}
      </ul>
      {next && nextPlace ? <p className="border-t border-edge pt-4 text-[14px] text-ink-muted">Buy the {nextPlace.name} to grow {next.name}.</p> : null}
      <ActionButton block className="mt-4" onClick={onClose}>Close</ActionButton>
    </FleetDialog>
  );
}
