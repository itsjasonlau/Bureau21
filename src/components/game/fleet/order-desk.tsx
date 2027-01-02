"use client";

import { useId, useState } from "react";
import { FormError } from "@/components/game/fleet/fleet-dialog";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { ShipStage } from "@/components/game/fleet/ship-stage";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toaster";
import { SHIPS, YARD } from "@/lib/fleet/config";
import type { FleetState, ShipKey } from "@/lib/fleet/types";
import { formatDuration, formatMoment, formatNumber, formatTons } from "@/lib/fleet-view/format";
import { maxBatches, previewOrder } from "@/lib/fleet-view/preview";

interface OrderDeskProps {
  state: FleetState;
  send: FleetLink["send"];
}

export function CostRow({ label, value, short }: { label: string; value: string; short?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-[14px] text-ink-muted">{label}</dt>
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
      <label htmlFor={id} className="text-[14px] font-semibold text-ink">
        Batches
      </label>
      <p className="text-[14px] text-ink-muted">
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

function firstOrderNote(ship: ShipKey, batches: number): string {
  const limit = YARD.FIRST_ORDER_MAX_ALLOY;
  if (SHIPS[ship].batchAlloy * batches <= limit) return "Your first order is quick. Later ones take longer.";
  return `Your first order is quick up to ${limit} alloy. This one is larger, so it takes the normal time.`;
}

function blockReason(state: FleetState, ship: ShipKey): string | null {
  if (state.orders.length >= YARD.MAX_OPEN_ORDERS) return `The yard takes ${YARD.MAX_OPEN_ORDERS} orders at a time. Wait for one to finish.`;
  const limit = maxBatches(state, ship);
  if (limit.batches >= 1) return null;
  if (limit.limitedBy === "alloy") return "Not enough alloy. Smelt some ore first.";
  return `Not enough ${limit.limitedBy} for one batch.`;
}

export function OrderDesk({ state, send }: OrderDeskProps) {
  const [ship, setShip] = useState<ShipKey>("clerk");
  const [wanted, setWanted] = useState(1);
  const { busy, error, run, clearError } = useFleetAction(send);
  const limit = maxBatches(state, ship);
  const max = limit.batches;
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
    <section id="order" aria-labelledby="order-title" className="ui-panel scroll-mt-28">
      <ShipStage ship={ship} onPick={pickShip} />
      <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:gap-8">
        <div className="flex flex-col gap-4">
          <BatchField ship={ship} batches={batches} max={max} onChange={setWanted} />
          <div className="md:mt-auto">
            <ActionButton block variant="primary" disabled={blocked !== null} loading={busy} loadingLabel="Ordering" onClick={() => void order()}>
              Place order
            </ActionButton>
            {state.isFirstOrder && !blocked ? <p className="mt-2 text-[14px] text-ink-muted">{firstOrderNote(ship, batches)}</p> : null}
            {blocked ? <p className="mt-2 text-[14px] text-warning">{blocked}</p> : null}
            {limit.limitedBy === "alloy" && max < 1 ? (
              <a href="#smelter" className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent lg:hidden">
                Go to the smelter
              </a>
            ) : null}
            <FormError message={error} />
          </div>
        </div>
        <OrderCost state={state} ship={ship} batches={batches} />
      </div>
    </section>
  );
}
