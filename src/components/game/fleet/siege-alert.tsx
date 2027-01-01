"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlarmMark } from "@/components/game/fleet/holding-mark";
import { Countdown, ServerClock } from "@/components/game/fleet/server-clock";
import type { FleetState } from "@/lib/fleet/types";
import { EVENT_DELAY_MS, POLL_MS } from "@/lib/fleet-view/refresh";

interface Alert {
  place: string;
  battleAt: string;
  others: number;
  isPirates: boolean;
  offsetMs: number;
}

function toAlert(state: FleetState): Alert | null {
  const [first, ...rest] = [...state.incoming].sort((a, b) => Date.parse(a.battleAt) - Date.parse(b.battleAt));
  if (!first) return null;
  return {
    place: state.holdings.find((holding) => holding.key === first.holdingKey)?.name ?? "Your land",
    battleAt: first.battleAt,
    others: rest.length,
    isPirates: first.isPirates ?? false,
    offsetMs: Date.parse(state.now) - Date.now(),
  };
}

/** The battle is fought by whoever reads next, so an alert that is already due is asked about again at poll speed. */
function nextCheckDelay(alert: Alert): number {
  const left = Date.parse(alert.battleAt) - (Date.now() + alert.offsetMs);
  return left > 0 ? left + EVENT_DELAY_MS.min + Math.random() * EVENT_DELAY_MS.spread : POLL_MS;
}

function useSiegeAlert(): Alert | null {
  const [alert, setAlert] = useState<Alert | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    let isShown = false;

    async function check() {
      const res = await fetch("/api/game/fleet/state", { cache: "no-store", signal: controller.signal });
      if (!res.ok) throw new Error(`Fleet state answered ${res.status}`);
      const next = toAlert(((await res.json()) as { state: FleetState }).state);
      isShown = next !== null;
      setAlert(next);
      if (next) timer = setTimeout(run, nextCheckDelay(next));
    }
    // A failed first check stays silent. Later ones keep the alert up and try again.
    const run = () =>
      void check().catch(() => {
        if (isShown && !controller.signal.aborted) timer = setTimeout(run, POLL_MS);
      });

    run();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return alert;
}

/** Lobby strip shown only while the player's land is under attack. Says nothing if fleets are unavailable. */
export function SiegeAlert() {
  const alert = useSiegeAlert();

  if (!alert) return null;
  return (
    <ServerClock offsetMs={alert.offsetMs}>
      <Link
        href="/war"
        className="ui-panel ui-panel--danger mx-auto mb-3 flex min-h-[44px] w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <AlarmMark className="h-4 w-4 shrink-0 text-danger" />
        <span className="font-semibold">{alert.isPirates ? `Pirates are coming for ${alert.place}.` : `${alert.place} is under attack.`}</span>
        <span className="text-ink-muted">
          <Countdown to={alert.battleAt} lead="Battle in" done="The battle is due now" className="font-semibold tabular-nums text-danger" />
          {alert.others > 0 ? `, and ${alert.others} more coming` : ""}
        </span>
        <span className="font-semibold text-accent underline underline-offset-4 sm:ml-auto">Go and defend</span>
      </Link>
    </ServerClock>
  );
}
