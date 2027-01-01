import { HoldingKindPath } from "@/components/game/fleet/holding-mark";
import { FleetsOnChart } from "@/components/game/fleet/chart-fleets";
import type { FleetView, HoldingView } from "@/lib/fleet/types";
import type { HolderKind, HoldingStatus } from "@/lib/fleet-view/holding-status";
import { toPointList, type ChartLayout, type Plot } from "@/lib/fleet-view/map-layout";

export interface ChartEntry {
  plot: Plot;
  holding: HoldingView;
  status: HoldingStatus;
}

interface ChartDrawingProps {
  chart: ChartLayout;
  entries: ChartEntry[];
  fleets: FleetView[];
  nowMs: number;
  selectedKey: string | null;
  patternId: string;
  onSelect: (key: string) => void;
}

const MARK_CLASS: Record<HolderKind, string> = {
  you: "fill-accent stroke-accent-ink",
  pirates: "fill-surface-raised stroke-ink-muted",
  pilot: "fill-surface-raised stroke-warning",
  empty: "fill-surface-raised stroke-ink-faint",
};

const RING_CLASS: Record<HolderKind, string> = {
  you: "stroke-accent",
  pirates: "stroke-edge-strong",
  pilot: "stroke-warning",
  empty: "stroke-edge-strong",
};

function Patterns({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-pirates`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="7" className="stroke-ink-faint" strokeWidth="1" strokeOpacity="0.28" />
      </pattern>
      <pattern id={`${id}-pilot`} width="9" height="9" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1" className="fill-warning" fillOpacity="0.3" />
      </pattern>
    </defs>
  );
}

function PlotShape({ entry, patternId, selected, onSelect }: {
  entry: ChartEntry;
  patternId: string;
  selected: boolean;
  onSelect: (key: string) => void;
}) {
  const { plot, status } = entry;
  const points = toPointList(plot.outline);
  const texture = status.holder === "pirates" || status.holder === "pilot" ? `url(#${patternId}-${status.holder})` : null;
  return (
    <g onClick={() => onSelect(plot.key)} className="group cursor-pointer">
      <polygon
        points={points}
        className={`transition-opacity ${status.holder === "you" ? "fill-accent/20" : "fill-surface"}`}
      />
      {texture ? <polygon points={points} fill={texture} /> : null}
      <polygon
        points={points}
        className={`fill-accent transition-opacity ${selected ? "opacity-[0.12]" : "opacity-0 group-hover:opacity-[0.07]"}`}
      />
      <polygon points={points} fill="none" className="stroke-edge-strong" strokeWidth="1" />
    </g>
  );
}

/** Drawn after every plot so a neighbour's edge never covers it. */
function PlotEdge({ entry, selected }: { entry: ChartEntry; selected: boolean }) {
  const { plot, status } = entry;
  const points = toPointList(plot.outline);
  const attacked = status.attacks.length > 0;
  if (!selected && !attacked && status.holder !== "you") return null;
  return (
    <polygon
      points={points}
      fill="none"
      strokeLinejoin="round"
      strokeWidth={selected ? 3 : 2}
      strokeDasharray={attacked && !selected ? "8 5" : undefined}
      className={attacked ? "stroke-danger" : "stroke-accent"}
    />
  );
}

function PlotMark({ entry, radius }: { entry: ChartEntry; radius: number }) {
  const { plot, holding, status } = entry;
  const scale = (radius * 1.25) / 24;
  const contested = status.attacks.length > 0 || status.yourAttacks.some((fleet) => fleet.status === "sieging");
  const ringTone = status.attacks.length > 0 ? "stroke-danger" : "stroke-accent";
  return (
    <g transform={`translate(${plot.mark[0]} ${plot.mark[1]})`} className={MARK_CLASS[status.holder]}>
      <circle r={radius} className={RING_CLASS[status.holder]} strokeWidth="1.5" />
      <g transform={`scale(${scale}) translate(-12 -12)`}>
        <HoldingKindPath kind={holding.kind} />
      </g>
      {contested ? (
        <circle
          r={radius + 4.5}
          fill="none"
          strokeWidth="2.5"
          strokeDasharray="7 4"
          className={`${ringTone} motion-safe:animate-pulse`}
        />
      ) : null}
    </g>
  );
}

function StationShape({ chart }: { chart: ChartLayout }) {
  return (
    <g>
      {chart.borders.map(([from, to]) => (
        <line key={to.join()} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} className="stroke-ink-muted" strokeWidth="2" />
      ))}
      <polygon points={toPointList(chart.station)} className="fill-surface-raised stroke-ink-muted" strokeWidth="2" />
      {chart.station.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3" className="fill-ink-muted" />
      ))}
    </g>
  );
}

export function ChartDrawing({ chart, entries, fleets, nowMs, selectedKey, patternId, onSelect }: ChartDrawingProps) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${chart.width} ${chart.height}`} className="block h-auto w-full">
      <Patterns id={patternId} />
      {entries.map((entry) => (
        <PlotShape
          key={entry.plot.key}
          entry={entry}
          patternId={patternId}
          selected={selectedKey === entry.plot.key}
          onSelect={onSelect}
        />
      ))}
      <StationShape chart={chart} />
      {entries.map((entry) => (
        <PlotEdge key={entry.plot.key} entry={entry} selected={selectedKey === entry.plot.key} />
      ))}
      {chart.titles.map((title) => (
        <text
          key={title.name}
          x={title.at[0]}
          y={title.at[1]}
          textAnchor={title.anchor}
          className="font-display fill-ink-muted uppercase"
          fontSize={chart.width > 500 ? 13 : 11}
          letterSpacing="2"
        >
          {title.name}
        </text>
      ))}
      <g pointerEvents="none">
        {entries.map((entry) => (
          <PlotMark key={entry.plot.key} entry={entry} radius={chart.markRadius} />
        ))}
        <FleetsOnChart entries={entries} fleets={fleets} nowMs={nowMs} size={chart.markRadius * 1.3} />
      </g>
    </svg>
  );
}
