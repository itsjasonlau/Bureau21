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

interface CountdownProps {
  to: string;
  /** Words in front of the time, such as "Arrives in". Left out once the moment has passed. */
  lead?: string;
  /** The whole text once the moment has passed. */
  done: string;
  className?: string;
}

/** Live time left. */
export function Countdown({ to, lead, done, className = "tabular-nums" }: CountdownProps) {
  const left = Date.parse(to) - useServerNow();
  if (left <= 0) return <span className={className}>{done}</span>;
  return (
    <>
      {lead ? `${lead} ` : null}
      <time dateTime={to} className={className}>
        {formatCountdown(left)}
      </time>
    </>
  );
}

/** A large countdown with a line under it that changes once the moment has passed. */
export function CountdownBlock({ to, caption, doneCaption, className }: {
  to: string;
  caption: string;
  doneCaption: string;
  className: string;
}) {
  const isDue = Date.parse(to) <= useServerNow();
  return (
    <>
      <Countdown to={to} done="Now" className={`block font-semibold leading-tight tabular-nums ${className}`} />
      {isDue ? doneCaption : caption}
    </>
  );
}
