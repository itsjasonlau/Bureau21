import type { FleetState } from "@/lib/fleet/types";
import { nextEventAt } from "@/lib/fleet-view/preview";

export const POLL_MS = 30_000;
/** Many battles fall due in the same second, so browsers spread out their refetches. */
export const EVENT_DELAY_MS = { min: 1_500, spread: 4_000 };
const UNAVAILABLE = 503;

/** Time until the next refetch: the regular poll, or sooner when a countdown ends first. */
export function refreshDelay(state: FleetState, serverNowMs: number, random: number): number {
  const due = nextEventAt(state, serverNowMs);
  if (due === null) return POLL_MS;
  return Math.min(POLL_MS, due - serverNowMs + EVENT_DELAY_MS.min + random * EVENT_DELAY_MS.spread);
}

/** The server also answers 503 when it is only busy. */
export function isNotOpen(status: number | null, message: string): boolean {
  return status === UNAVAILABLE && /not open/i.test(message);
}
