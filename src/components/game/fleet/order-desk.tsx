"use client";

import { useId, useState } from "react";
import { FormError } from "@/components/game/fleet/fleet-dialog";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { ShipBlueprint } from "@/components/game/fleet/ship-mark";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toaster";
import { SHIPS, WEAPON_BEATS, YARD } from "@/lib/fleet/config";
import { SHIP_KEYS, type FleetState, type ShipKey } from "@/lib/fleet/types";
import { formatDuration, formatMoment, formatNumber, formatTons } from "@/lib/fleet-view/format";
import { maxBatches, previewOrder } from "@/lib/fleet-view/preview";

interface OrderDeskProps {
  state: FleetState;
  send: FleetLink["send"];
}

/** Drawn to one scale: a 20 ton hull is about 2.7 times as long as a 1 ton one. */
const DRAWING_SIZE: Record<ShipKey, string> = {
  clerk: "h-12 w-12 sm:h-16 sm:w-16",
  bailiff: "h-20 w-20 sm:h-28 sm:w-28",
  inspector: "h-28 w-28 sm:h-44 sm:w-44",
};

function targetName(ship: ShipKey): string {
  const target = SHIP_KEYS.find((key) => SHIPS[key].weapon === WEAPON_BEATS[SHIPS[ship].weapon]);
  return target ? SHIPS[target].name : "";
}

function Slip({ ship, checked, onPick }: { ship: ShipKey; checked: boolean; onPick: () => void }) {
  const spec = SHIPS[ship];
  return (
    <label
      className={`group relative flex cursor-pointer flex-col items-center justify-end border-b-2 px-1 pb-3 pt-6 text-center transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
        checked ? "border-accent bg-accent/10" : "border-edge-strong hover:bg-accent/5"
      }`}
    >
      <input type="radio" name="ship" value={ship} checked={checked} onChange={onPick} className="sr-only" />
      <ShipBlueprint
        ship={ship}
        className={`${DRAWING_SIZE[ship]} transition-colors ${checked ? "text-accent" : "text-ink-faint group-hover:text-ink-muted"}`}
      />
      <span className={`mt-3 text-sm font-semibold ${checked ? "text-accent" : "text-ink"}`}>{spec.name}</span>
      <span className="text-[12px] text-ink-muted">{formatTons(spec.tons)}</span>
      <span className="text-[12px] text-ink-muted">beats {targetName(ship)}</span>
    </label>
  );
}

function CostRow({ label, value, short }: { label: string; value: string; short?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className={`text-right text-sm font-semibold tabular-nums ${short ? "text-danger" : "text-ink"}`}>{value}</dd>
    </div>
  );
}

function OrderCost({ state, ship, batches }: { state: FleetState; ship: ShipKey; batches: number }) {
  const nowMs = useServerNow();
  const order = previewOrder(state, ship, batches, nowMs);
  return (
    <dl className="divide-y divide-edge border-y border-edge">
      <CostRow label="You get" value={`${formatNumber(order.quantity)} ${SHIPS[ship].name}${order.quantity === 1 ? "" : "s"}, ${formatTons(order.tons)}`} />
      <CostRow label="Alloy" value={`${formatNumber(order.alloy)} (you have ${formatNumber(state.alloy)})`} short={order.alloy > state.alloy} />
      <CostRow label="Credits" value={`${formatNumber(order.credits)} (you have ${formatNumber(state.credits)})`} short={order.credits > state.credits} />
      <CostRow label="Build time" value={formatDuration(order.buildMs)} />
      <CostRow label={state.orders.length > 0 ? "Ready, after the queue" : "Ready"} value={formatMoment(order.finishesAt, nowMs)} />
      <CostRow
        label="Dock space after"
        value={`${formatNumber(state.dockUsed + order.tons)} of ${formatTons(state.dockMax)}`}
        short={state.dockUsed + order.tons > state.dockMax}
      />
    </dl>
  );
}

function BatchField({ ship, batches, max, onChange }: { ship: ShipKey; batches: number; max: number; onChange: (n: number) => void }) {
  const id = useId();
  const spec = SHIPS[ship];
  const set = (value: number) => onChange(Math.min(Math.max(1, max), Math.max(1, Math.floor(value) || 1)));
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        Batches
      </label>
      <p className="text-[12px] text-ink-muted">
        One batch is {spec.batch} {spec.name}
        {spec.batch === 1 ? "" : "s"}
      </p>
      <div className="mt-2 flex gap-2">
        <ActionButton size="sm" className="w-11 text-base" disabled={batches <= 1} onClick={() => set(batches - 1)} aria-label="One batch fewer">
          −
        </ActionButton>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={batches}
          onFocus={(event) => event.target.select()}
          onChange={(event) => set(Number(event.target.value.replace(/\D/g, "")))}
          className="h-11 w-20 rounded-control border border-edge-strong bg-surface-sunken text-center text-base tabular-nums text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />
        <ActionButton size="sm" className="w-11 text-base" disabled={batches >= max} onClick={() => set(batches + 1)} aria-label="One batch more">
          +
        </ActionButton>
        <ActionButton size="sm" disabled={max < 1 || batches === max} onClick={() => set(max)}>
          Most
        </ActionButton>
      </div>
    </div>
  );
}

function blockReason(state: FleetState, ship: ShipKey): string | null {
  if (state.orders.length >= YARD.MAX_OPEN_ORDERS) return `The yard takes ${YARD.MAX_OPEN_ORDERS} orders at a time. Wait for one to finish.`;
  const limit = maxBatches(state, ship);
  if (limit.batches >= 1) return null;
  if (limit.limitedBy === "alloy") return "Not enough alloy. Smelt some ore first.";
  return `Not enough ${limit.limitedBy} for one batch.`;
}

function ShipChoice({ ship, onPick }: { ship: ShipKey; onPick: (ship: ShipKey) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="sr-only">Ship type</legend>
      <div className="fleet-slipway grid grid-cols-3 items-stretch">
        {SHIP_KEYS.map((key) => (
          <Slip key={key} ship={key} checked={ship === key} onPick={() => onPick(key)} />
        ))}
      </div>
    </fieldset>
  );
}

export function OrderDesk({ state, send }: OrderDeskProps) {
  const [ship, setShip] = useState<ShipKey>("clerk");
  const [wanted, setWanted] = useState(1);
  const { busy, error, run, clearError } = useFleetAction(send);
  const max = maxBatches(state, ship).batches;
  const batches = Math.min(wanted, Math.max(1, max));
  const blocked = blockReason(state, ship);

  function pickShip(next: ShipKey) {
    setShip(next);
    setWanted(1);
    clearError();
  }

  const order = () =>
    run("build", { ship, batches }, () => {
      toast(`${SHIPS[ship].name} order placed`, "info");
      setWanted(1);
    });

  return (
    <section id="order" aria-labelledby="order-title" className="ui-panel ui-panel--accent scroll-mt-28 overflow-hidden">
      <h2 id="order-title" className="px-4 pt-4 font-display text-sm uppercase tracking-[0.06em] sm:px-6 sm:pt-5">
        Order ships
      </h2>
      <ShipChoice ship={ship} onPick={pickShip} />
      <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:gap-8">
        <div className="flex flex-col gap-4">
          <BatchField ship={ship} batches={batches} max={max} onChange={setWanted} />
          <div className="md:mt-auto">
            <ActionButton block variant="primary" disabled={blocked !== null} loading={busy} loadingLabel="Ordering" onClick={() => void order()}>
              Place order
            </ActionButton>
            {blocked ? <p className="mt-2 text-[13px] text-warning">{blocked}</p> : null}
            <FormError message={error} />
          </div>
        </div>
        <OrderCost state={state} ship={ship} batches={batches} />
      </div>
    </section>
  );
}
