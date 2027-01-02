"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { TimeLeft, useBridgeNow } from "@/components/game/bridge/clock";
import { ShipBadge } from "@/components/game/fleet/art";
import { fleetGlance, type GlanceCell } from "@/lib/bridge/glance";
import { YARD_HREF } from "@/lib/bridge/path";
import { SHIPS } from "@/lib/fleet/config";
import { SHIP_KEYS, type FleetState } from "@/lib/fleet/types";
import { formatNumber, formatTons } from "@/lib/fleet-view/format";

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

interface RowProps {
  href: string;
  label: string;
  value: string;
  tone?: string;
  children?: ReactNode;
}

function Row({ href, label, value, tone = "text-ink", children }: RowProps) {
  return (
    <li>
      <Link href={href} className={`block min-h-[44px] px-4 py-2.5 text-[14px] transition-colors hover:bg-accent/10 ${FOCUS}`}>
        <span className="flex items-baseline justify-between gap-4">
          <span className="text-ink-muted">{label}</span>
          <span className={`text-right font-semibold tabular-nums ${tone}`}>{value}</span>
        </span>
        {children}
      </Link>
    </li>
  );
}

function Hangar({ state }: { state: FleetState }) {
  return (
    <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
      {SHIP_KEYS.filter((ship) => state.hangar[ship] > 0).map((ship) => (
        <span key={ship} className="inline-flex items-center gap-1.5 tabular-nums text-ink">
          <ShipBadge ship={ship} className="h-6 w-6" />
          <span className="sr-only">{SHIPS[ship].name}s </span>
          {formatNumber(state.hangar[ship])}
        </span>
      ))}
    </span>
  );
}

function Event({ text, clock, more }: GlanceCell) {
  return (
    <span className="mt-0.5 block leading-snug text-ink-muted">
      {text ? <span className="block">{text}</span> : null}
      {clock ? (
        <span className="block">
          <TimeLeft {...clock} className="font-semibold text-ink" />
        </span>
      ) : null}
      {more ? <span className="block">{more}</span> : null}
    </span>
  );
}

/** Ships, builds, fleets and land. Each line opens the screen that deals with it. */
export function FleetGlance({ state }: { state: FleetState }) {
  const view = fleetGlance(state, useBridgeNow());
  const isAnyAway = state.fleets.some((fleet) => fleet.status !== "garrison");
  return (
    <section aria-labelledby="fleet-glance-title" className="ui-panel overflow-hidden">
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 px-4">
        <h2 id="fleet-glance-title" className="text-[18px] font-semibold text-ink">
          Your fleet
        </h2>
        <Link
          href={view.newReports > 0 ? "/war#reports" : "/war"}
          className={`inline-flex min-h-[44px] items-center text-[14px] font-semibold text-accent underline underline-offset-4 ${FOCUS}`}
        >
          {view.newReports > 0 ? `${view.newReports} new battle ${view.newReports === 1 ? "report" : "reports"}` : "Fleet Command"}
        </Link>
      </div>
      <ul className="divide-y divide-edge border-t border-edge">
        <Row href={YARD_HREF} label="Ships ready" value={view.readyTons > 0 ? formatTons(view.readyTons) : "None"}>
          {view.readyTons > 0 ? <Hangar state={state} /> : null}
        </Row>
        <Row href={`${YARD_HREF}#queue`} label="Building" value={view.building.value}>
          {state.orders.length > 0 ? <Event {...view.building} /> : null}
        </Row>
        <Row href="/war" label="Fleets out" value={view.away.value}>
          {isAnyAway ? <Event {...view.away} /> : null}
        </Row>
        <Row href="/war#map" label="Land held" value={view.land.value} tone={view.isThreatened ? "text-danger" : "text-ink"}>
          <Event {...view.land} />
        </Row>
      </ul>
    </section>
  );
}
