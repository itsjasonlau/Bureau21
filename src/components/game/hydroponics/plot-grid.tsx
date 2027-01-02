"use client";

import { useState } from "react";
import { countOf, whole } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { formatWait, growthProgress, isRipe, msLeft } from "@/lib/garden/growth";
import { PROPERTIES } from "@/lib/hydroponics/config";
import { cropDisplayName } from "@/lib/hydroponics/display";
import { hasStoreRoom } from "@/lib/hydroponics/engine";
import type { HydroponicsGameState, OwnedProperty, PlotState } from "@/lib/hydroponics/types";
import { CropArt } from "./crop-art";
import { Outcome, SELECT_CLASS } from "./farm-parts";
import { LIGHT_TEXT, gradeName, placeName, refillPlan } from "./farm-text";
import { SeedPicker } from "./seed-picker";

interface Props {
  property: OwnedProperty;
  state: HydroponicsGameState;
  now: number;
  unlockedCrops: string[];
  credits?: number;
  news?: string | null;
  error?: string | null;
  isBusy?: (key: string) => boolean;
  onSelect?: (propertyId: string) => void;
  onPlant: (plotId: string, cropId: string) => void;
  onHarvest: (plotId: string) => void;
  onHarvestAll: () => void;
  onReplantAll: () => void;
}

const idle = () => false;

/** The heart of the page: what grows here, how long it still needs, and one thing to do for each plot. */
export function PlotGrid({ property, state, now, unlockedCrops, credits = 0, news, error, isBusy = idle, onSelect, onPlant, onHarvest, onHarvestAll, onReplantAll }: Props) {
  const [openPlotId, setOpenPlotId] = useState<string | null>(null);
  const { plots } = property;
  const ripe = plots.filter((plot) => isRipe(plot, now));
  const refill = refillPlan(plots, credits);
  const canSwitch = onSelect !== undefined && state.properties.length > 1;
  const openAt = plots.findIndex((plot) => plot.id === openPlotId && !plot.cropId);
  const type = PROPERTIES.find((p) => p.id === property.id)?.type ?? "indoor";

  return (
    <Panel aria-labelledby="farm-plots-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 id="farm-plots-title" tabIndex={-1} className="scroll-mt-24 text-[20px] font-semibold text-ink outline-none">{canSwitch ? "Your plots" : placeName(property.id)}</h2>
        {canSwitch ? <PlacePicker owned={state.properties} selectedId={property.id} now={now} onSelect={onSelect} /> : null}
      </div>
      <p className="mt-1 text-[14px] text-ink-muted">{LIGHT_TEXT[type]}</p>
      <Outcome news={news} error={error} />

      {ripe.length > 1 || refill ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {ripe.length > 1 ? <ActionButton variant="primary" onClick={onHarvestAll} loading={isBusy("harvestAll")} loadingLabel="Harvesting">Harvest all {ripe.length}</ActionButton> : null}
          {refill ? (
            <ActionButton onClick={onReplantAll} disabled={refill.count === 0} loading={isBusy("replantAll")} loadingLabel="Planting">
              {refill.count > 0 ? `Plant ${refill.count} more ${refill.cropName} for ${whole(refill.cost)}` : `More ${refill.cropName} needs ${countOf(refill.needs, "credit")}`}
            </ActionButton>
          ) : null}
        </div>
      ) : null}

      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {plots.map((plot, i) => (
          <Plot
            key={plot.id}
            plot={plot}
            label={type === "mixed" ? `Plot ${i + 1}, ${plot.plotType}` : `Plot ${i + 1}`}
            now={now}
            isFull={!hasStoreRoom(state, plot, plot.yieldAmount)}
            isBusy={isBusy(`plot:${plot.id}`) || (isBusy("harvestAll") && isRipe(plot, now)) || (isBusy("replantAll") && !plot.cropId)}
            onPlant={() => setOpenPlotId(plot.id)}
            onHarvest={() => onHarvest(plot.id)}
          />
        ))}
      </ul>

      {openAt >= 0 ? (
        <SeedPicker
          plot={plots[openAt]}
          title={`What should grow in plot ${openAt + 1}?`}
          state={state}
          credits={credits}
          now={now}
          unlockedCrops={unlockedCrops}
          onPick={(cropId) => { onPlant(plots[openAt].id, cropId); setOpenPlotId(null); }}
          onClose={() => setOpenPlotId(null)}
        />
      ) : null}
    </Panel>
  );
}

function PlacePicker({ owned, selectedId, now, onSelect }: { owned: readonly OwnedProperty[]; selectedId: string; now: number; onSelect: (id: string) => void }) {
  return (
    <label className="w-full sm:w-80">
      <span className="sr-only">Which place to show</span>
      <select value={selectedId} onChange={(event) => onSelect(event.target.value)} className={SELECT_CLASS}>
        {owned.map(({ id, plots }) => {
          const ready = plots.filter((plot) => isRipe(plot, now)).length;
          return <option key={id} value={id}>{placeName(id)}{ready > 0 ? `, ${ready} ready` : ""}</option>;
        })}
      </select>
    </label>
  );
}

interface PlotProps { plot: PlotState; label: string; now: number; isFull: boolean; isBusy: boolean; onPlant: () => void; onHarvest: () => void }

function Plot({ plot, label, now, isFull, isBusy, onPlant, onHarvest }: PlotProps) {
  if (!plot.cropId) {
    return (
      <li className="flex min-h-[216px] flex-col rounded-control border border-dashed border-edge-strong p-3">
        <p className="text-[14px] text-ink-muted">{label}</p>
        <p className="my-auto text-center text-[18px] font-semibold text-ink-muted">Empty</p>
        <ActionButton variant="primary" block onClick={onPlant} loading={isBusy} loadingLabel="Planting" aria-label={`Plant in ${label}`}>Plant</ActionButton>
      </li>
    );
  }

  const name = cropDisplayName(plot.cropId);
  const isReady = isRipe(plot, now);
  return (
    <li className="flex min-h-[216px] flex-col rounded-control border border-edge bg-surface-sunken p-3">
      <p className="text-[14px] text-ink-muted">{label}</p>
      <div className="my-1 flex justify-center"><CropArt cropId={plot.cropId} size={80} /></div>
      <h3 className="text-[16px] font-semibold leading-tight text-ink">{name}</h3>
      <p className="text-[14px] text-ink-muted">{whole(plot.yieldAmount)} {gradeName(plot.qualityTier)}</p>
      <div className="mt-auto pt-3">
        {isReady
          ? <ActionButton variant="primary" block onClick={onHarvest} disabled={isFull} loading={isBusy} loadingLabel="Picking" aria-label={isFull ? `Your store is too full for the ${name} in ${label}` : `Harvest ${name} in ${label}`}>{isFull ? "Store full" : "Harvest"}</ActionButton>
          : (
            <>
              <p className="text-[18px] font-semibold tabular-nums text-ink">{formatWait(msLeft(plot, now))}</p>
              <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-edge">
                <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${growthProgress(plot, now)})` }} />
              </div>
            </>
          )}
      </div>
    </li>
  );
}
