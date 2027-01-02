"use client";

import { useCallback, useEffect, useState } from "react";

/** Seconds left until a cooldown ends. Counts against the clock, so a sleeping tab wakes up right. */
export function useCountdown(): { left: number; start: (seconds: number) => void } {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const isRunning = endsAt > now;

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const start = useCallback((seconds: number) => {
    const at = Date.now();
    setNow(at);
    setEndsAt(at + seconds * 1000);
  }, []);

  return { left: Math.max(0, Math.ceil((endsAt - now) / 1000)), start };
}
