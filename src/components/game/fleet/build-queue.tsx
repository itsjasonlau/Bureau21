"use client";

import "./fleet.css";
import { useRef } from "react";
import { ShipArt } from "@/components/game/fleet/art";
import { Countdown, useServerNow } from "@/components/game/fleet/server-clock";
import { usePauseOffScreen } from "@/components/game/fleet/use-on-screen";
import { SHIPS, YARD } from "@/lib/fleet/config";
import type { BuildOrderView, FleetState, ShipKey } from "@/lib/fleet/types";
import { formatMoment, formatNumber } from "@/lib/fleet-view/format";
import { buildProgress, isBuildingFirstOrder } from "@/lib/fleet-view/preview";

const orderName = ({ ship, quantity }: BuildOrderView) => `${formatNumber(quantity)} ${SHIPS[ship].name}${quantity === 1 ? "" : "s"}`;

/** The plan of a ship with as much of it plated over as is done, and the welders at the edge. */
function HullInProgress({ ship, progress }: { ship: ShipKey; progress: number }) {
  const sizes = "(min-width: 640px) 480px, 100vw";
  const left = (1 - progress) * 100;
  return (
    <div aria-hidden="true" className="relative mx-auto aspect-[1024/640] w-full max-w-[480px]">
      <ShipArt ship={ship} sizes={sizes} className="fleet-plan absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 overflow-hidden" style={{ transform: `translateX(${-left}%)` }}>
        <div className="absolute inset-0" style={{ transform: `translateX(${left}%)` }}>
          <ShipArt ship={ship} sizes={sizes} className="h-full w-full" />
        </div>
      </div>
      <div className="absolute inset-0" style={{ transform: `translateX(${progress * 100}%)` }}>
        <div className="fleet-weld absolute inset-y-[12%] left-0" />
      </div>
    </div>
  );
}

function OnTheSlip({ order, isFirst }: { order: BuildOrderView; isFirst: boolean }) {
  const nowMs = useServerNow();
  const progress = buildProgress(order, nowMs, isFirst);
  return (
    <li className="relative grid items-center gap-x-6 px-4 pb-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:px-6">
      <div className="fleet-label relative z-10">
        <p className="font-display text-xl leading-tight text-ink sm:text-2xl">{orderName(order)}</p>
        <p className="mt-1 text-[13px] text-ink-muted">Building now, ready {formatMoment(Date.parse(order.completesAt), nowMs)}</p>
        <p className="mt-3">
          <Countdown to={order.completesAt} done="Done" className="text-3xl font-semibold leading-none tabular-nums text-ink" />
        </p>
        <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
      <HullInProgress ship={order.ship} progress={progress} />
    </li>
  );
}

function Waiting({ order }: { order: BuildOrderView }) {
  const nowMs = useServerNow();
  return (
    <li className="relative flex items-center gap-4 border-t border-edge bg-[#04090d]/50 px-4 py-3 sm:px-6">
      <ShipArt ship={order.ship} sizes="128px" className="fleet-plan !opacity-50 h-10 w-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{orderName(order)}</p>
        <p className="text-[12px] text-ink-muted">Waiting, ready {formatMoment(Date.parse(order.completesAt), nowMs)}</p>
      </div>
      <Countdown to={order.completesAt} done="Done" className="shrink-0 text-base font-semibold tabular-nums text-ink" />
    </li>
  );
}

export function BuildQueue({ state }: { state: FleetState }) {
  const frame = useRef<HTMLElement>(null);
  usePauseOffScreen(frame);
  const [current, ...waiting] = [...state.orders].sort((a, b) => Date.parse(a.completesAt) - Date.parse(b.completesAt));
  return (
    <section
      ref={frame}
      id="queue"
      aria-labelledby="queue-title"
      className={`scroll-mt-28 ${current ? "fleet-space fleet-bay overflow-hidden rounded-panel ring-1 ring-edge" : "border-t border-edge px-1"}`}
    >
      <div className={`relative flex items-baseline justify-between gap-3 py-4 ${current ? "px-4 sm:px-6" : ""}`}>
        <h2 id="queue-title" className="font-display text-sm uppercase tracking-[0.06em]">
          Build queue
        </h2>
        <p className="text-[13px] tabular-nums text-ink-muted">
          {state.orders.length} of {YARD.MAX_OPEN_ORDERS} orders
        </p>
      </div>
      {current ? (
        <ol>
          <OnTheSlip key={current.id} order={current} isFirst={isBuildingFirstOrder(state)} />
          {waiting.map((order) => (
            <Waiting key={order.id} order={order} />
          ))}
        </ol>
      ) : (
        <p className="pb-2 text-[13px] text-ink-muted">Nothing is being built.</p>
      )}
    </section>
  );
}
