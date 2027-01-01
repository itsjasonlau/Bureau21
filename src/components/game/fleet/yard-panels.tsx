"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { FormError } from "@/components/game/fleet/fleet-dialog";
import { Countdown, useServerNow } from "@/components/game/fleet/server-clock";
import { ShipMark } from "@/components/game/fleet/ship-mark";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toaster";
import { SHIPS, YARD } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type FleetState } from "@/lib/fleet/types";
import { formatMoment, formatNumber, formatTons } from "@/lib/fleet-view/format";
import { maxSmelt } from "@/lib/fleet-view/preview";

const TITLE_CLASS = "font-display text-sm uppercase tracking-[0.06em]";

function Gauge({ label, used, max, unit }: { label: string; used: number; max: number; unit: string }) {
  const share = max > 0 ? Math.min(1, used / max) : 0;
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-ink-muted">{label}</span>
        <span className="tabular-nums text-ink">
          <span className="font-semibold">{formatNumber(used)}</span> of {formatNumber(max)} {unit}
        </span>
      </p>
      <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-sunken ring-1 ring-edge">
        <div
          className="h-full origin-left rounded-full bg-accent transition-transform duration-300 motion-reduce:transition-none"
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
    </div>
  );
}

function NothingToSmelt({ ore }: { ore: number }) {
  if (ore > 0) {
    return <p className="text-[13px] leading-relaxed text-ink-muted">The yard is out of capacity for now. It refills through the day.</p>;
  }
  return (
    <p className="text-[13px] leading-relaxed text-ink-muted">
      You have no ore.{" "}
      <Link href="/primaris/mining-rig" className="inline-flex min-h-[44px] items-center font-semibold text-accent underline underline-offset-4">
        Go to the Mining Rig
      </Link>
    </p>
  );
}

function SmeltForm({ state, send }: { state: FleetState; send: FleetLink["send"] }) {
  const id = useId();
  const max = maxSmelt(state);
  const [wanted, setWanted] = useState<number | null>(null);
  const { busy, error, run } = useFleetAction(send);
  const amount = Math.min(wanted ?? max, max);

  const smelt = () =>
    run("smelt", { ore: amount }, () => {
      toast(`Smelted ${formatNumber(amount)} alloy`, "gain");
      setWanted(null);
    });

  if (max === 0) return <NothingToSmelt ore={state.ore} />;
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        Ore to smelt
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={amount}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setWanted(Number(event.target.value.replace(/\D/g, "")))}
          className="h-11 w-24 rounded-control border border-edge-strong bg-surface-sunken text-center text-base tabular-nums text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />
        <ActionButton variant="primary" className="flex-1" disabled={amount < 1} loading={busy} onClick={() => void smelt()}>
          Smelt
        </ActionButton>
      </div>
      <p className="mt-2 text-[12px] text-ink-muted">1 ore makes 1 alloy and uses 1 capacity.</p>
      <FormError message={error} />
    </div>
  );
}

export function SmeltPanel({ state, send }: { state: FleetState; send: FleetLink["send"] }) {
  return (
    <section id="smelter" aria-labelledby="smelt-title" className="ui-panel scroll-mt-28 space-y-4 p-4 sm:p-5">
      <h2 id="smelt-title" className={TITLE_CLASS}>
        Smelter
      </h2>
      <dl className="flex gap-8">
        <div>
          <dt className="text-[13px] text-ink-muted">Alloy</dt>
          <dd className="text-3xl font-semibold leading-tight tabular-nums text-ink">{formatNumber(state.alloy)}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-ink-muted">Ore</dt>
          <dd className="text-3xl font-semibold leading-tight tabular-nums text-ink-muted">{formatNumber(state.ore)}</dd>
        </div>
      </dl>
      <Gauge label="Yard capacity" used={state.capacity} max={state.capacityMax} unit="ready" />
      <p className="text-[12px] leading-relaxed text-ink-muted">
        Capacity grows by {YARD.CAPACITY_PER_DAY} a day and saves up to {state.capacityMax}.
      </p>
      <SmeltForm state={state} send={send} />
    </section>
  );
}

export function BuildQueue({ state }: { state: FleetState }) {
  const nowMs = useServerNow();
  const orders = [...state.orders].sort((a, b) => Date.parse(a.completesAt) - Date.parse(b.completesAt));
  return (
    <section id="queue" aria-labelledby="queue-title" className="ui-panel scroll-mt-28 p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="queue-title" className={TITLE_CLASS}>
          Build queue
        </h2>
        <p className="text-[13px] tabular-nums text-ink-muted">
          {orders.length} of {YARD.MAX_OPEN_ORDERS} orders
        </p>
      </div>
      {orders.length === 0 ? (
        <p className="text-[13px] text-ink-muted">Nothing is being built.</p>
      ) : (
        <ol className="divide-y divide-edge">
          {orders.map((order, index) => (
            <li key={order.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <ShipMark ship={order.ship} className={`h-8 w-8 shrink-0 ${index === 0 ? "text-accent" : "text-ink-faint"}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">
                  {formatNumber(order.quantity)} {SHIPS[order.ship].name}
                  {order.quantity === 1 ? "" : "s"}
                </p>
                <p className="text-[12px] text-ink-muted">
                  {index === 0 ? "Building now, ready" : "Waiting, ready"} {formatMoment(Date.parse(order.completesAt), nowMs)}
                </p>
              </div>
              <Countdown to={order.completesAt} done="Done" className="shrink-0 text-base font-semibold tabular-nums text-ink" />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function HangarPanel({ state }: { state: FleetState }) {
  return (
    <section aria-labelledby="hangar-title" className="ui-panel space-y-4 p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="hangar-title" className={TITLE_CLASS}>
          Hangar
        </h2>
        <p className="text-[13px] tabular-nums text-ink-muted">{formatTons(tonsOf(state.hangar))} ready</p>
      </div>
      <ul className="divide-y divide-edge">
        {SHIP_KEYS.map((ship) => (
          <li key={ship} className="flex items-center gap-3 py-2">
            <ShipMark ship={ship} className={`h-7 w-7 shrink-0 ${state.hangar[ship] > 0 ? "text-accent" : "text-ink-faint/50"}`} />
            <span className="flex-1 text-sm text-ink">{SHIPS[ship].name}</span>
            <span className={`text-base font-semibold tabular-nums ${state.hangar[ship] > 0 ? "text-ink" : "text-ink-faint"}`}>
              {formatNumber(state.hangar[ship])}
            </span>
          </li>
        ))}
      </ul>
      <Gauge label="Dock space" used={state.dockUsed} max={state.dockMax} unit="tons" />
      <p className="text-[12px] leading-relaxed text-ink-muted">Counts every ship you have: here, being built and away.</p>
    </section>
  );
}
