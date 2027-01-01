"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { TimeLeft, useBridgeNow } from "@/components/game/bridge/clock";
import { ShipBadge } from "@/components/game/fleet/art";
import { YARD_HREF } from "@/lib/bridge/path";
import { fleetGlance, type FleetGlanceView } from "@/lib/bridge/glance";
import { SHIPS } from "@/lib/fleet/config";
import { SHIP_KEYS, type FleetState } from "@/lib/fleet/types";
import { formatNumber, formatTons } from "@/lib/fleet-view/format";

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

function Cell({ href, label, value, tone = "text-ink", children }: {
  href: string;
  label: string;
  value: string;
  tone?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex bg-surface">
      <Link href={href} className={`group flex min-h-[44px] w-full flex-col px-4 py-3.5 transition-colors hover:bg-accent/10 ${FOCUS}`}>
        <span className="text-[13px] text-ink-muted group-hover:text-accent">{label}</span>
        <span className={`mt-0.5 text-lg font-semibold leading-tight tabular-nums ${tone}`}>{value}</span>
        <span className="mt-1.5 text-[13px] leading-snug text-ink-muted">{children}</span>
      </Link>
    </li>
  );
}

function Hangar({ state }: { state: FleetState }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {SHIP_KEYS.map((ship) => (
        <span key={ship} className={`inline-flex items-center gap-1 tabular-nums ${state.hangar[ship] > 0 ? "text-ink" : "text-ink-faint"}`}>
          <ShipBadge ship={ship} className="h-6 w-6" isDim={state.hangar[ship] === 0} />
          <span className="sr-only">{SHIPS[ship].name}s </span>
          {formatNumber(state.hangar[ship])}
        </span>
      ))}
    </span>
  );
}

function Event({ text, clock, more }: FleetGlanceView["building"]) {
  return (
    <>
      {text}
      {clock ? (
        <>
          {" "}
          <span className="block">
            <TimeLeft {...clock} className="font-semibold text-ink" />
          </span>
        </>
      ) : null}
      {more ? <span className="block">{more}</span> : null}
    </>
  );
}

/** Ships, builds, fleets and land in one strip. Each part opens the screen that deals with it. */
export function FleetGlance({ state }: { state: FleetState }) {
  const view = fleetGlance(state, useBridgeNow());
  return (
    <section aria-labelledby="fleet-glance-title" className="ui-panel overflow-hidden">
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 px-4">
        <h2 id="fleet-glance-title" className="font-display text-sm uppercase tracking-[0.06em] text-ink">
          Your fleet
        </h2>
        <Link
          href={view.newReports > 0 ? "/war#reports" : "/war"}
          className={`inline-flex min-h-[44px] items-center text-[13px] font-semibold text-accent underline underline-offset-4 ${FOCUS}`}
        >
          {view.newReports > 0 ? `${view.newReports} new battle ${view.newReports === 1 ? "report" : "reports"}` : "Open Fleet Command"}
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-px border-t border-edge bg-edge min-[360px]:grid-cols-2 xl:grid-cols-4">
        <Cell href={YARD_HREF} label="Ships ready" value={formatTons(view.readyTons)}>
          <Hangar state={state} />
        </Cell>
        <Cell href={`${YARD_HREF}#queue`} label="Building" value={view.building.value}>
          <Event {...view.building} />
        </Cell>
        <Cell href="/war" label="Fleets out" value={view.away.value}>
          <Event {...view.away} />
        </Cell>
        <Cell href="/war#map" label="Land held" value={view.land.value} tone={view.isThreatened ? "text-danger" : "text-ink"}>
          <Event {...view.land} />
        </Cell>
      </ul>
    </section>
  );
}
