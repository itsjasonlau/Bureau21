"use client";

import { useId } from "react";
import { ShipMark } from "@/components/game/fleet/ship-mark";
import { ActionButton } from "@/components/ui/action-button";
import { NO_SHIPS, SHIPS } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type ShipCounts, type ShipKey } from "@/lib/fleet/types";
import { formatNumber, formatTons } from "@/lib/fleet-view/format";
import { fillFleet } from "@/lib/fleet-view/preview";

interface ShipPickerProps {
  title: string;
  available: ShipCounts;
  picked: ShipCounts;
  limitTons: number;
  onChange: (ships: ShipCounts) => void;
}

const STEP_CLASS =
  "flex h-11 w-11 items-center justify-center text-lg text-ink-muted transition-colors hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:opacity-35";

function clampCount(value: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
}

interface ShipRowProps {
  ship: ShipKey;
  available: number;
  count: number;
  onCount: (count: number) => void;
}

function ShipRow({ ship, available, count, onCount }: ShipRowProps) {
  const id = useId();
  const spec = SHIPS[ship];
  const empty = available === 0;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <ShipMark ship={ship} className={`h-8 w-8 shrink-0 ${empty ? "text-ink-faint/50" : "text-accent"}`} />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-sm font-semibold text-ink">
          {spec.name} <span aria-hidden="true" className="text-[12px] font-normal text-ink-muted">{spec.tons}t</span>
          <span className="sr-only">, {formatTons(spec.tons)} each</span>
        </label>
        <p className="text-[12px] text-ink-muted">
          {empty ? "None in the hangar" : `${formatNumber(available)} ready`}
        </p>
      </div>
      <div className="flex shrink-0 items-center rounded-control border border-edge-strong bg-surface-sunken">
        <button type="button" className={STEP_CLASS} disabled={count <= 0} onClick={() => onCount(count - 1)} aria-label={`One ${spec.name} fewer`}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={count}
          disabled={empty}
          onFocus={(event) => event.target.select()}
          onChange={(event) => onCount(clampCount(Number(event.target.value.replace(/\D/g, "")), available))}
          className="h-11 w-[3.75rem] bg-transparent px-0 text-center text-base tabular-nums text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-35"
        />
        <button type="button" className={STEP_CLASS} disabled={count >= available} onClick={() => onCount(count + 1)} aria-label={`One ${spec.name} more`}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </li>
  );
}

function TonnageGauge({ tons, limit }: { tons: number; limit: number }) {
  const over = tons > limit;
  const share = limit > 0 ? Math.min(1, tons / limit) : 0;
  return (
    <div>
      <p className="flex items-baseline justify-between text-[13px]" aria-live="polite">
        <span className={`text-base font-semibold tabular-nums ${over ? "text-danger" : "text-ink"}`}>{formatTons(tons)}</span>
        <span className="text-ink-muted">{over ? "Over the limit of " : "Limit "}{formatTons(limit)}</span>
      </p>
      <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-sunken ring-1 ring-edge">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-200 motion-reduce:transition-none ${over ? "bg-danger" : "bg-accent"}`}
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
    </div>
  );
}

export function ShipPicker({ title, available, picked, limitTons, onChange }: ShipPickerProps) {
  return (
    <fieldset>
      <legend className="text-[13px] font-semibold text-ink">{title}</legend>
      <ul className="divide-y divide-edge">
        {SHIP_KEYS.map((ship) => (
          <ShipRow
            key={ship}
            ship={ship}
            available={available[ship]}
            count={picked[ship]}
            onCount={(count) => onChange({ ...picked, [ship]: count })}
          />
        ))}
      </ul>
      <TonnageGauge tons={tonsOf(picked)} limit={limitTons} />
      <div className="mt-3 flex gap-2">
        <ActionButton size="sm" onClick={() => onChange(fillFleet(available, limitTons))}>
          Send all that fit
        </ActionButton>
        <ActionButton size="sm" onClick={() => onChange(NO_SHIPS)} disabled={tonsOf(picked) === 0}>
          Clear
        </ActionButton>
      </div>
    </fieldset>
  );
}
