/**
 * Decides what to send next. The server allows 30 actions a minute, and a
 * sweep over a big garden is more than that, so picks or plantings in one dome
 * go out together as one action that names the beds.
 */
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { findPlot, type PendingAction } from "./predict";

export interface Batch { request: HydroponicsAction; ids: number[] }

const single = (p: PendingAction): Batch => ({ request: p.action, ids: [p.id] });
const MIN_BATCH = 2;

/** `pending` is in tap order; only the unbroken run at its head can be joined, so order is kept. */
export function nextBatch(confirmed: HydroponicsGameState, pending: readonly PendingAction[]): Batch | null {
  const first = pending[0];
  if (!first) return null;
  const { action } = first;
  if (action.action !== "harvest" && action.action !== "plant") return single(first);
  const propertyId = findPlot(confirmed, action.plotId)?.propertyId;
  const property = confirmed.properties.find((p) => p.id === propertyId);
  if (!property) return single(first);

  const inDome = new Set(property.plots.map((p) => p.id));
  const run: { id: number; plotId: string }[] = [];
  for (const p of pending) {
    const a = p.action;
    if ((a.action !== "harvest" && a.action !== "plant") || a.action !== action.action || !inDome.has(a.plotId)) break;
    if (a.action === "plant" && action.action === "plant" && a.cropId !== action.cropId) break;
    run.push({ id: p.id, plotId: a.plotId });
  }
  const chosen = new Set(run.map((r) => r.plotId));
  if (chosen.size < MIN_BATCH) return single(first);
  const ids = run.map((r) => r.id);
  const plotIds = [...chosen];
  return action.action === "harvest"
    ? { request: { action: "harvestAll", propertyId: property.id, plotIds }, ids }
    : { request: { action: "replantAll", propertyId: property.id, plotIds, cropId: action.cropId }, ids };
}

/** True when the very same thing is still waiting for its answer. Selling ten and then ten more is two sales, and the store count already shows it. */
export function isRepeat(action: HydroponicsAction, pending: readonly PendingAction[]): boolean {
  if (action.action === "sell") return false;
  const wanted = JSON.stringify(action);
  return pending.some((p) => JSON.stringify(p.action) === wanted);
}

/** Beds the server left alone although the answer was a success, such as when the store filled up. */
export function leftUndone(after: HydroponicsGameState, actions: readonly HydroponicsAction[]): number {
  return actions.filter((a) => {
    if (a.action === "harvest") return findPlot(after, a.plotId)?.cropId !== null;
    if (a.action === "plant") return findPlot(after, a.plotId)?.cropId === null;
    return false;
  }).length;
}
