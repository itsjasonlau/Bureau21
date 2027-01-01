"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlarmMark } from "@/components/game/fleet/holding-mark";
import { Countdown, ServerClock } from "@/components/game/fleet/server-clock";
import type { FleetState } from "@/lib/fleet/types";

interface Alert {
  place: string;
  battleAt: string;
  others: number;
  offsetMs: number;
}

function toAlert(state: FleetState): Alert | null {
  const [first, ...rest] = [...state.incoming].sort((a, b) => Date.parse(a.battleAt) - Date.parse(b.battleAt));
  if (!first) return null;
  return {
    place: state.holdings.find((holding) => holding.key === first.holdingKey)?.name ?? "Your land",
    battleAt: first.battleAt,
    others: rest.length,
    offsetMs: Date.parse(state.now) - Date.now(),
  };
}

/** Lobby strip shown only while the player's land is under attack. Says nothing if fleets are unavailable. */
export function SiegeAlert() {
  const [alert, setAlert] = useState<Alert | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/game/fleet/state", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<{ state: FleetState }>) : null))
      .then((data) => setAlert(data ? toAlert(data.state) : null))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!alert) return null;
  return (
    <ServerClock offsetMs={alert.offsetMs}>
      <Link
        href="/war"
        className="ui-panel ui-panel--danger mx-auto mb-3 flex min-h-[44px] w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <AlarmMark className="h-4 w-4 shrink-0 text-danger" />
        <span className="font-semibold">{alert.place} is under attack.</span>
        <span className="text-ink-muted">
          Battle in <Countdown to={alert.battleAt} className="font-semibold tabular-nums text-danger" />
          {alert.others > 0 ? `, and ${alert.others} more coming` : ""}
        </span>
        <span className="font-semibold text-accent underline underline-offset-4 sm:ml-auto">Go and defend</span>
      </Link>
    </ServerClock>
  );
}
