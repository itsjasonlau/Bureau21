"use client";

import "./fleet.css";
import Image from "next/image";
import Link from "next/link";
import { useId, useRef, type ReactNode } from "react";
import { SECTOR_BACKDROP, STATION_TOP } from "@/components/game/fleet/art";
import { ChartGround } from "@/components/game/fleet/chart-drawing";
import { FleetsOnChart } from "@/components/game/fleet/chart-fleets";
import { AlarmMark, SafeMark } from "@/components/game/fleet/holding-mark";
import { PlaceNode } from "@/components/game/fleet/place-node";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { usePauseOffScreen } from "@/components/game/fleet/use-on-screen";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState } from "@/lib/fleet/types";
import { formatTons } from "@/lib/fleet-view/format";
import { holdingStatus } from "@/lib/fleet-view/holding-status";
import { TALL_CHART, WIDE_CHART, type ChartLayout } from "@/lib/fleet-view/map-layout";

interface SectorMapProps {
  state: FleetState;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  /** Shown over the top of the map. */
  children?: ReactNode;
}

type ChartSize = "wide" | "tall";

const PLACE_WIDTH_PERCENT: Record<ChartSize, number> = { wide: 21, tall: 46 };

const percent = (value: number, whole: number) => `${(value / whole) * 100}%`;

/** The home station in the middle. Its name sits below it on a wide map and beside it on a phone. */
function StationLink({ chart, size, docked }: { chart: ChartLayout; size: ChartSize; docked: number }) {
  const [x, y] = chart.stationCentre;
  const diameter = percent(chart.stationRadius * 2, chart.width);
  return (
    <Link
      href="/station/shipyard"
      className="group absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      style={{ left: percent(x, chart.width), top: percent(y, chart.height), width: diameter }}
    >
      <Image
        src={STATION_TOP}
        alt=""
        width={768}
        height={768}
        sizes={size === "wide" ? "200px" : "130px"}
        draggable={false}
        className="fleet-turning h-full w-full object-contain"
      />
      <span
        className={`fleet-label absolute whitespace-nowrap rounded-chip bg-[#04090d]/75 px-2 py-1 ${
          size === "wide" ? "left-1/2 top-full mt-1 -translate-x-1/2 text-center" : "right-full top-1/2 mr-1.5 max-[359px]:mr-0.5 max-[359px]:px-1 -translate-y-1/2 text-right"
        }`}
      >
        <span className="block text-[13px] font-semibold leading-tight text-ink group-hover:underline group-hover:underline-offset-4">Station</span>
        <span className="block text-[12px] leading-tight tabular-nums text-ink-muted">
          {formatTons(docked)} docked
          <span className="sr-only">. Open the shipyard.</span>
        </span>
      </span>
    </Link>
  );
}

function Chart({ chart, size, state, selectedKey, onSelect }: Omit<SectorMapProps, "children"> & { chart: ChartLayout; size: ChartSize }) {
  const glowId = useId();
  const nowMs = useServerNow();
  const entries = chart.plots.flatMap((plot) => {
    const holding = state.holdings.find((h) => h.key === plot.key);
    return holding ? [{ plot, holding, status: holdingStatus(holding, state, nowMs) }] : [];
  });
  return (
    <div className={`fleet-chart relative ${size === "wide" ? "hidden md:block" : "mx-auto max-w-[480px] md:hidden"}`}>
      <ChartGround chart={chart} entries={entries} selectedKey={selectedKey} glowId={glowId} onSelect={onSelect} />
      <StationLink chart={chart} size={size} docked={tonsOf(state.hangar)} />
      {entries.map((entry) => (
        <PlaceNode
          key={entry.plot.key}
          chart={chart}
          entry={entry}
          selected={selectedKey === entry.plot.key}
          widthPercent={PLACE_WIDTH_PERCENT[size]}
          onSelect={onSelect}
        />
      ))}
      <FleetsOnChart chart={chart} entries={entries} fleets={state.fleets} nowMs={nowMs} />
    </div>
  );
}

const KEY_ITEMS = [
  { label: "Yours", holder: "you" },
  { label: "Pirates", holder: "pirates" },
  { label: "Other pilots", holder: "pilot" },
];

function MapKey() {
  return (
    <ul aria-label="Map key" className="fleet-label flex flex-wrap gap-x-5 gap-y-2 px-4 pb-4 pt-2 text-[12px] text-ink-muted">
      {KEY_ITEMS.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span aria-hidden="true" className={`fleet-world fleet-key-ring fleet-world--${item.holder}`}>
            <span className="fleet-world-ring !inset-0" />
          </span>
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

/** The inner sectors from above. Two layouts of the same space, one per screen shape. */
export function SectorMap({ children, ...props }: SectorMapProps) {
  const frame = useRef<HTMLElement>(null);
  usePauseOffScreen(frame);
  return (
    <section
      ref={frame}
      id="map"
      aria-labelledby="map-title"
      className="fleet-space scroll-mt-28 overflow-hidden max-md:-mx-3 md:rounded-panel md:ring-1 md:ring-edge"
    >
      <h2 id="map-title" className="sr-only">
        Inner sectors
      </h2>
      <Image src={SECTOR_BACKDROP} alt="" width={2048} height={1365} sizes="(min-width: 1280px) 940px, 100vw" preload draggable={false} className="fleet-backdrop absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden="true" className="fleet-map-shade absolute inset-0" />
      <div className="relative">
        {children}
        <Chart {...props} chart={WIDE_CHART} size="wide" />
        <Chart {...props} chart={TALL_CHART} size="tall" />
        <MapKey />
      </div>
    </section>
  );
}
