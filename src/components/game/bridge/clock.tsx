"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { formatCountdown } from "@/lib/fleet-view/format";

const TICK_MS = 1000;

interface ClockValue {
  /** Server time when the page was made. The first paint shows this moment on both sides. */
  startMs: number;
  /** Device clock to server clock. */
  offsetMs: number;
}

const ClockContext = createContext<ClockValue>({ startMs: 0, offsetMs: 0 });

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, TICK_MS);
  return () => clearInterval(timer);
}

const readSeconds = () => Math.floor(Date.now() / TICK_MS);

export function BridgeClock({ children, ...value }: ClockValue & { children: ReactNode }) {
  return <ClockContext.Provider value={value}>{children}</ClockContext.Provider>;
}

/** Server time to the second, from the first paint on. */
export function useTicker({ startMs, offsetMs }: ClockValue): number {
  return useSyncExternalStore(
    subscribe,
    () => readSeconds() * TICK_MS + offsetMs,
    () => startMs,
  );
}

export function useBridgeNow(): number {
  return useTicker(useContext(ClockContext));
}

/** "Arrives in 12m 05s", or `done` once the moment has passed. */
export function TimeLeft({ to, lead, done, className = "" }: { to: number; lead?: string; done: string; className?: string }) {
  const left = to - useBridgeNow();
  if (left <= 0) return <span className={className}>{done}</span>;
  return (
    <>
      {lead ? `${lead} ` : null}
      <time dateTime={new Date(to).toISOString()} className={`whitespace-nowrap tabular-nums ${className}`}>
        {formatCountdown(left)}
      </time>
    </>
  );
}
