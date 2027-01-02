import type { FleetState } from "@/lib/fleet/types";
import { isNotOpen } from "@/lib/fleet-view/refresh";

export type FleetSnapshot =
  | { phase: "loading" }
  | { phase: "closed" }
  | { phase: "failed"; message: string }
  | { phase: "ready"; state: FleetState; offsetMs: number; refreshError: string | null };

export function isOlder(state: FleetState, than: FleetState | null): boolean {
  return than !== null && Date.parse(state.now) < Date.parse(than.now);
}

/** Keeps the newest state; answers can arrive out of order. */
export function withState(previous: FleetSnapshot, state: FleetState, deviceNowMs: number): FleetSnapshot {
  if (previous.phase === "ready" && isOlder(state, previous.state)) return previous;
  return { phase: "ready", state, offsetMs: Date.parse(state.now) - deviceNowMs, refreshError: null };
}

export function withFailure(previous: FleetSnapshot, status: number | null, message: string): FleetSnapshot {
  if (isNotOpen(status, message)) return { phase: "closed" };
  if (previous.phase === "ready") return { ...previous, refreshError: message };
  return { phase: "failed", message };
}
