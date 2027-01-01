import { PlaceArt } from "@/components/game/fleet/art";
import type { ChartEntry } from "@/components/game/fleet/chart-drawing";
import { AlarmMark, KIND_LABEL, SafeMark } from "@/components/game/fleet/holding-mark";
import type { HoldingKind } from "@/lib/fleet/types";
import type { HolderKind, HoldingStatus } from "@/lib/fleet-view/holding-status";
import type { ChartLayout } from "@/lib/fleet-view/map-layout";

const HOLDER_TEXT: Record<HolderKind, string> = {
  you: "text-accent",
  pirates: "text-ink-muted",
  pilot: "text-warning",
  empty: "text-ink-muted",
};

/** Where each picture has its subject, and how close to go for it to fill the round. */
const WORLD_CROP: Record<HoldingKind, string> = {
  mine: "object-[66%_50%] scale-[1.05]",
  dock: "object-[86%_50%] scale-[1.1]",
  relay: "object-[72%_0%] origin-top scale-[1.45]",
  refinery: "object-[78%_50%] origin-[50%_65%] scale-[1.15]",
};

const percent = (value: number, whole: number) => `${(value / whole) * 100}%`;

function World({ entry, selected }: { entry: ChartEntry; selected: boolean }) {
  const { holding, status } = entry;
  const isAttacked = status.attacks.length > 0;
  const isContested = isAttacked || status.yourAttacks.some((fleet) => fleet.status === "sieging");
  return (
    <span aria-hidden="true" className={`fleet-world fleet-world--${status.holder}`}>
      <span className="fleet-world-art">
        <PlaceArt kind={holding.kind} sizes="(min-width: 768px) 140px, 84px" className={`h-full w-full ${WORLD_CROP[holding.kind]}`} />
      </span>
      <span className="fleet-world-ring" />
      {isContested ? (
        <span className={isAttacked ? "[--alarm:var(--t-danger)]" : "[--alarm:var(--t-accent)]"}>
          <span className="fleet-world-alarm" />
          <span className="fleet-world-alarm fleet-world-alarm--wave" />
        </span>
      ) : null}
      {selected ? <span className="fleet-reticle" /> : null}
    </span>
  );
}

function PlaceText({ name, status }: { name: string; status: HoldingStatus }) {
  const isAttacked = status.attacks.length > 0;
  return (
    <span className="fleet-label min-w-0">
      <span className="block text-[13px] font-semibold leading-tight text-ink group-hover:underline group-hover:underline-offset-4">{name}</span>
      {isAttacked ? (
        <span className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-danger">
          <AlarmMark className="h-3 w-3 shrink-0" />
          {status.attacks.every((attack) => attack.isPirates) ? "Pirates coming" : "Under attack"}
        </span>
      ) : (
        <span className={`mt-0.5 block max-w-full truncate text-[12px] font-medium ${HOLDER_TEXT[status.holder]}`}>{status.holderLabel}</span>
      )}
      <span className="flex items-center gap-1 whitespace-nowrap text-[11px] tabular-nums text-ink-muted group-data-[side=left]:justify-end max-[359px]:gap-0.5 max-[359px]:tracking-tight">
        {status.isSafe ? <SafeMark className="h-3 w-3 shrink-0 text-success" /> : null}
        {status.isSafe ? <span className="sr-only">Protected. </span> : null}
        {status.detail}
      </span>
    </span>
  );
}

interface PlaceNodeProps {
  chart: ChartLayout;
  entry: ChartEntry;
  selected: boolean;
  /** Share of the chart the whole button may take. */
  widthPercent: number;
  onSelect: (key: string) => void;
}

/** One place on the map: its world, and its name on the outer side. */
export function PlaceNode({ chart, entry, selected, widthPercent, onSelect }: PlaceNodeProps) {
  const { plot, holding, status } = entry;
  const [x, y] = plot.mark;
  const isLeft = plot.labelSide === "left";
  const edge = isLeft ? chart.width - x - chart.markRadius : x - chart.markRadius;
  return (
    <button
      type="button"
      data-side={plot.labelSide}
      aria-pressed={selected}
      onClick={() => onSelect(holding.key)}
      className={`fleet-place group absolute flex min-h-[56px] -translate-y-1/2 items-center gap-[1.1cqw] rounded-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent max-md:gap-2 ${
        isLeft ? "flex-row-reverse text-right" : "text-left"
      }`}
      style={{
        top: percent(y, chart.height),
        width: `${widthPercent}%`,
        [isLeft ? "right" : "left"]: percent(edge, chart.width),
        ["--world" as string]: `${((chart.markRadius * 2) / chart.width) * 100}cqw`,
      }}
    >
      <World entry={entry} selected={selected} />
      <span className="sr-only">{holding.sector}, {KIND_LABEL[holding.kind]}. </span>
      <PlaceText name={holding.name} status={status} />
    </button>
  );
}
