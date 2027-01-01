"use client";

import Link from "next/link";
import { useId } from "react";
import { ChartDrawing } from "@/components/game/fleet/chart-drawing";
import { AlarmMark, KIND_LABEL, SafeMark } from "@/components/game/fleet/holding-mark";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState, HoldingView } from "@/lib/fleet/types";
import { formatTons } from "@/lib/fleet-view/format";
import { holdingStatus, type HolderKind, type HoldingStatus } from "@/lib/fleet-view/holding-status";
import { TALL_CHART, WIDE_CHART, type ChartLayout, type Plot } from "@/lib/fleet-view/map-layout";

interface SectorMapProps {
  state: FleetState;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}

const HOLDER_TEXT: Record<HolderKind, string> = {
  you: "text-accent",
  pirates: "text-ink-muted",
  pilot: "text-warning",
  empty: "text-ink-faint",
};

const LABEL_WIDTH_PERCENT = { wide: 20, tall: 44 };
const LABEL_GAP = 7;

const percent = (value: number, whole: number) => `${(value / whole) * 100}%`;

function PlotLabel({ holding, status }: { holding: HoldingView; status: HoldingStatus }) {
  const attacked = status.attacks.length > 0;
  return (
    <>
      <span className="block text-[13px] font-semibold leading-tight text-ink">{holding.name}</span>
      {attacked ? (
        <span className="mx-1 mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-danger">
          <AlarmMark className="h-3 w-3" />
          Under attack
        </span>
      ) : (
        <span className={`mt-0.5 block max-w-full truncate text-[12px] font-medium ${HOLDER_TEXT[status.holder]}`}>
          {status.holderLabel}
        </span>
      )}
      <span className="flex items-center gap-1 whitespace-nowrap text-[11px] tabular-nums text-ink-muted max-[359px]:gap-0.5 max-[359px]:tracking-tight">
        {status.isSafe ? <SafeMark className="h-3 w-3 shrink-0 text-success" /> : null}
        {status.isSafe ? <span className="sr-only">Protected. </span> : null}
        {status.detail}
      </span>
    </>
  );
}

interface PlotButtonProps {
  chart: ChartLayout;
  plot: Plot;
  holding: HoldingView;
  status: HoldingStatus;
  selected: boolean;
  widthPercent: number;
  onSelect: (key: string) => void;
}

function PlotButton({ chart, plot, holding, status, selected, widthPercent, onSelect }: PlotButtonProps) {
  const [x, y] = plot.mark;
  const isLeft = plot.labelSide === "left";
  const inset = percent(chart.markRadius * 2 + LABEL_GAP, chart.width);
  const edge = isLeft ? chart.width - x - chart.markRadius : x - chart.markRadius;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(holding.key)}
      className={`absolute flex min-h-[56px] -translate-y-1/2 flex-col justify-center rounded-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        isLeft ? "items-end text-right" : "items-start text-left"
      }`}
      style={{
        top: percent(y, chart.height),
        width: `${widthPercent}%`,
        [isLeft ? "right" : "left"]: percent(edge, chart.width),
        [isLeft ? "paddingRight" : "paddingLeft"]: inset,
      }}
    >
      <span className="sr-only">{holding.sector}, {KIND_LABEL[holding.kind]}. </span>
      <PlotLabel holding={holding} status={status} />
    </button>
  );
}

function StationLink({ chart, docked }: { chart: ChartLayout; docked: number }) {
  const [x, y] = chart.stationCentre;
  return (
    <Link
      href="/station/shipyard"
      className="absolute flex h-[72px] w-[84px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-control text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent md:h-24 md:w-28"
      style={{ left: percent(x, chart.width), top: percent(y, chart.height) }}
    >
      <span className="text-[12px] font-semibold text-ink md:text-[13px]">Station</span>
      <span className="text-[11px] leading-tight tabular-nums text-ink-muted">
        {formatTons(docked)}
        <span className="sr-only"> ready in the hangar. Open the shipyard.</span>
      </span>
    </Link>
  );
}

function Chart({ chart, size, state, selectedKey, onSelect }: SectorMapProps & { chart: ChartLayout; size: "wide" | "tall" }) {
  const patternId = useId().replaceAll(":", "");
  const nowMs = useServerNow();
  const entries = chart.plots.flatMap((plot) => {
    const holding = state.holdings.find((h) => h.key === plot.key);
    return holding ? [{ plot, holding, status: holdingStatus(holding, state, nowMs) }] : [];
  });
  return (
    <div className={`relative ${size === "wide" ? "hidden md:block" : "mx-auto max-w-[460px] md:hidden"}`}>
      <ChartDrawing
        chart={chart}
        entries={entries}
        fleets={state.fleets}
        nowMs={nowMs}
        selectedKey={selectedKey}
        patternId={patternId}
        onSelect={onSelect}
      />
      {entries.map(({ plot, holding, status }) => (
        <PlotButton
          key={plot.key}
          chart={chart}
          plot={plot}
          holding={holding}
          status={status}
          selected={selectedKey === plot.key}
          widthPercent={LABEL_WIDTH_PERCENT[size]}
          onSelect={onSelect}
        />
      ))}
      <StationLink chart={chart} docked={tonsOf(state.hangar)} />
    </div>
  );
}

const KEY_ITEMS = [
  { label: "Yours", swatch: "bg-accent/25 border-accent border-2" },
  { label: "Pirates", swatch: "fleet-hatch border-ink-faint" },
  { label: "Other pilots", swatch: "fleet-dots border-warning" },
];

function MapKey() {
  return (
    <ul aria-label="Map key" className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-[12px] text-ink-muted">
      {KEY_ITEMS.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`h-3.5 w-5 border ${item.swatch}`} />
          {item.label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <SafeMark className="h-3.5 w-3.5 text-success" />
        Protected
      </li>
      <li className="flex items-center gap-1.5">
        <AlarmMark className="h-3.5 w-3.5 text-danger" />
        Under attack
      </li>
    </ul>
  );
}

/** Land chart of the inner sectors. Two drawings of the same land, one per screen shape. */
export function SectorMap(props: SectorMapProps) {
  return (
    <section id="map" aria-labelledby="map-title" className="scroll-mt-20">
      <h2 id="map-title" className="sr-only">
        Inner sectors
      </h2>
      <Chart {...props} chart={WIDE_CHART} size="wide" />
      <Chart {...props} chart={TALL_CHART} size="tall" />
      <MapKey />
    </section>
  );
}
