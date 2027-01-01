import type { HoldingView } from "@/lib/fleet/types";
import type { HolderKind, HoldingStatus } from "@/lib/fleet-view/holding-status";
import { toPointList, type ChartLayout, type Plot } from "@/lib/fleet-view/map-layout";

export interface ChartEntry {
  plot: Plot;
  holding: HoldingView;
  status: HoldingStatus;
}

interface ChartGroundProps {
  chart: ChartLayout;
  entries: ChartEntry[];
  selectedKey: string | null;
  glowId: string;
  onSelect: (key: string) => void;
}

const LAND_FILL: Record<HolderKind, string> = {
  you: "fill-accent/[0.16]",
  pilot: "fill-warning/[0.07]",
  pirates: "fill-transparent",
  empty: "fill-transparent",
};

/** One holding's stretch of space. Clicking anywhere in it picks the holding. */
function Land({ entry, selected, onSelect }: { entry: ChartEntry; selected: boolean; onSelect: (key: string) => void }) {
  const { plot, status } = entry;
  const points = toPointList(plot.outline);
  const isAttacked = status.attacks.length > 0;
  return (
    <g onClick={() => onSelect(plot.key)} className="group cursor-pointer">
      <polygon points={points} className={isAttacked ? "fill-danger/[0.16]" : LAND_FILL[status.holder]} />
      <polygon points={points} className={`fill-ink transition-opacity ${selected ? "opacity-[0.1]" : "opacity-0 group-hover:opacity-[0.06]"}`} />
      <polygon points={points} fill="none" className="stroke-ink-muted/20" strokeWidth="1" />
    </g>
  );
}

/** Drawn after all land, so a neighbour never covers it. */
function LandEdge({ entry }: { entry: ChartEntry }) {
  const isAttacked = entry.status.attacks.length > 0;
  if (!isAttacked && entry.status.holder !== "you") return null;
  return (
    <polygon
      points={toPointList(entry.plot.outline)}
      fill="none"
      strokeLinejoin="round"
      strokeWidth="1.5"
      strokeDasharray={isAttacked ? "8 5" : undefined}
      className={isAttacked ? "stroke-danger" : "stroke-accent/80"}
    />
  );
}

/** Rings of traffic control around the station. They give the map its depth and its middle. */
function StationRings({ chart, glowId }: { chart: ChartLayout; glowId: string }) {
  const [x, y] = chart.stationCentre;
  const r = chart.stationRadius;
  return (
    <g pointerEvents="none">
      <radialGradient id={glowId}>
        <stop offset="0" className="[stop-color:rgb(var(--t-accent))]" stopOpacity="0.14" />
        <stop offset="1" className="[stop-color:rgb(var(--t-accent))]" stopOpacity="0" />
      </radialGradient>
      <circle cx={x} cy={y} r={r * 2.1} fill={`url(#${glowId})`} className="fleet-breathing" />
      {[1.25, 2.5, 3.75].map((step) => (
        <circle key={step} cx={x} cy={y} r={r * step} fill="none" strokeWidth="1" className="stroke-glow/20" strokeDasharray={step > 2 ? "2 7" : undefined} />
      ))}
      {chart.borders.map(([from, to]) => (
        <line key={to.join()} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} className="stroke-ink-muted/50" strokeWidth="1.5" />
      ))}
    </g>
  );
}

/** Everything that lies under the places: land, sector lines and names. */
export function ChartGround({ chart, entries, selectedKey, glowId, onSelect }: ChartGroundProps) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${chart.width} ${chart.height}`} className="relative block h-auto w-full">
      {entries.map((entry) => (
        <Land key={entry.plot.key} entry={entry} selected={selectedKey === entry.plot.key} onSelect={onSelect} />
      ))}
      <StationRings chart={chart} glowId={glowId} />
      {entries.map((entry) => (
        <LandEdge key={entry.plot.key} entry={entry} />
      ))}
      {chart.titles.map((title) => (
        <text
          key={title.name}
          x={title.at[0]}
          y={title.at[1]}
          textAnchor={title.anchor}
          className="font-display fill-ink-muted uppercase"
          fontSize={chart.width > 500 ? 14 : 11}
          letterSpacing="2.5"
        >
          {title.name}
        </text>
      ))}
    </svg>
  );
}
