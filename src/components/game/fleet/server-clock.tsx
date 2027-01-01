"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { formatCountdown } from "@/lib/fleet-view/format";

const TICK_MS = 1000;
const OffsetContext = createContext(0);

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, TICK_MS);
  return () => clearInterval(timer);
}

const readSeconds = () => Math.floor(Date.now() / TICK_MS);
const readServerSeconds = () => 0;

/** Shifts every countdown below it from the device clock to the server's. */
export function ServerClock({ offsetMs, children }: { offsetMs: number; children: ReactNode }) {
  return <OffsetContext.Provider value={offsetMs}>{children}</OffsetContext.Provider>;
}

/** Server time in milliseconds, to the second. */
export function useServerNow(): number {
  const offsetMs = useContext(OffsetContext);
  return useSyncExternalStore(subscribe, readSeconds, readServerSeconds) * TICK_MS + offsetMs;
}

/** Live time left. Shows `done` once the moment has passed. */
export function Countdown({ to, done = "any moment", className }: { to: string; done?: string; className?: string }) {
  const left = Date.parse(to) - useServerNow();
  return (
    <time dateTime={to} className={className ?? "tabular-nums"}>
      {left > 0 ? formatCountdown(left) : done}
    </time>
  );
}
