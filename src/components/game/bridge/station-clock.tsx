"use client";

import { useBridgeNow } from "@/components/game/bridge/clock";

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Hong_Kong" });

/** Game days and battle hours all run on Hong Kong time. */
export function StationClock() {
  const now = new Date(useBridgeNow());
  return (
    <p className="shrink-0 text-[14px] text-ink-muted">
      <time dateTime={now.toISOString()} className="font-semibold tabular-nums text-ink">
        {clock.format(now)}
      </time>{" "}
      Hong Kong time
    </p>
  );
}
