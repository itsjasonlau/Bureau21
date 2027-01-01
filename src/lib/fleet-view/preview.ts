/** Previews for the fleet screens. The server decides; nothing here is a rule. */
import { LAND, NO_SHIPS, SHIPS } from "@/lib/fleet/config";
import { battleTimeFor, orderCost, tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type BuildOrderView, type FleetState, type HoldingView, type ShipCounts, type ShipKey } from "@/lib/fleet/types";
import { formatTons } from "@/lib/fleet-view/format";

export interface OrderPreview {
  quantity: number;
  alloy: number;
  credits: number;
  buildMs: number;
  tons: number;
  finishesAt: number;
}

export function previewOrder(state: FleetState, ship: ShipKey, batches: number, nowMs: number): OrderPreview {
  const cost = orderCost(ship, batches, state.buildCreditsPerAlloy, state.isFirstOrder);
  const queueEndsAt = Math.max(nowMs, ...state.orders.map((order) => Date.parse(order.completesAt)));
  return { ...cost, tons: cost.quantity * SHIPS[ship].tons, finishesAt: queueEndsAt + cost.buildMs };
}

/** How much of an order is built, 0 to 1. Orders run one after another, so each starts when the one before is done. */
export function buildProgress(order: BuildOrderView, nowMs: number, isFirst = false): number {
  const { buildMs } = orderCost(order.ship, order.quantity / SHIPS[order.ship].batch, 0, isFirst);
  const left = Date.parse(order.completesAt) - nowMs;
  return Math.min(1, Math.max(0, 1 - left / buildMs));
}

/** Whether the oldest open order is the pilot's first ever, which is built faster: no ship exists outside the orders. */
export function isBuildingFirstOrder(state: FleetState): boolean {
  const ordered = state.orders.reduce((sum, order) => sum + order.quantity * SHIPS[order.ship].tons, 0);
  return state.orders.length > 0 && state.dockUsed === ordered && state.reports.length === 0;
}

export interface BatchLimit {
  batches: number;
  /** What runs out first. */
  limitedBy: "alloy" | "credits" | "dock space";
}

export function maxBatches(state: FleetState, ship: ShipKey): BatchLimit {
  const spec = SHIPS[ship];
  const limits: BatchLimit[] = [
    { limitedBy: "alloy", batches: Math.floor(state.alloy / spec.batchAlloy) },
    { limitedBy: "credits", batches: Math.floor(state.credits / (spec.batchAlloy * state.buildCreditsPerAlloy)) },
    { limitedBy: "dock space", batches: Math.floor((state.dockMax - state.dockUsed) / (spec.batch * spec.tons)) },
  ];
  const tightest = limits.reduce((best, limit) => (limit.batches < best.batches ? limit : best));
  return { ...tightest, batches: Math.max(0, tightest.batches) };
}

export function maxSmelt(state: FleetState): number {
  return Math.max(0, Math.min(state.ore, state.capacity));
}

export interface BattlePreview {
  arrivesAt: number;
  battleAt: number;
  onArrival: boolean;
}

/** When a fleet launched now would arrive and fight. */
export function previewBattle(holding: HoldingView, nowMs: number): BattlePreview {
  const arrivesAt = nowMs + holding.travelSeconds * 1000;
  if (!holding.owner) return { arrivesAt, battleAt: arrivesAt, onArrival: true };

  const hours = {
    defenceHour: holding.defenceHour,
    pendingDefenceHour: holding.nextDefenceHour?.hour ?? null,
    pendingDefenceHourAt: holding.nextDefenceHour ? new Date(holding.nextDefenceHour.from) : null,
    protectedUntil: holding.protectedUntil ? new Date(holding.protectedUntil) : null,
  };
  return { arrivesAt, battleAt: battleTimeFor(hours, new Date(arrivesAt)).getTime(), onArrival: false };
}

/** Tons that still fit in a garrison, counting reinforcements on the way. */
export function reinforcementRoom(state: FleetState, holding: HoldingView): number {
  const garrison = holding.garrison ? tonsOf(holding.garrison) : 0;
  const onTheWay = state.fleets
    .filter((f) => f.holdingKey === holding.key && f.purpose === "garrison" && f.status === "travelling")
    .reduce((sum, f) => sum + f.tons, 0);
  return Math.max(0, LAND.BATTLE_LIMIT_TONS - garrison - onTheWay);
}

/** What to do when land held plus attacks under way fills the limit. Null while there is room. */
export function landLimitAdvice(state: FleetState): string | null {
  const held = state.holdings.filter((h) => h.owner?.isYou).length;
  const attacks = state.fleets.filter((f) => f.purpose === "attack" && (f.status === "travelling" || f.status === "sieging"));
  if (held + attacks.length < state.holdingLimit) return null;
  if (attacks.length === 0) return `You hold ${held} places, which is the limit. Give one up to go after this one.`;
  const count = `${attacks.length} ${attacks.length === 1 ? "attack" : "attacks"}`;
  const wayOut = attacks.some((fleet) => fleet.canRecall) ? "Wait for the battle, or call a fleet back." : "Wait for the battle.";
  return `You can have ${state.holdingLimit} places, and attacks under way count. You hold ${held} and have ${count} under way. ${wayOut}`;
}

/** Ships can leave the hangar while they are picked, so a pick never asks for more than is there. */
export function clampShips(picked: ShipCounts, available: ShipCounts): ShipCounts {
  return SHIP_KEYS.reduce((ships, key) => ({ ...ships, [key]: Math.min(picked[key], available[key]) }), NO_SHIPS);
}

/** "120 tons against 300 tons", or null when the pick is at least as heavy or the target is unknown. */
export function outnumberedText(ships: ShipCounts, targetTons: number | null): string | null {
  const tons = tonsOf(ships);
  if (targetTons === null || tons === 0 || tons >= targetTons) return null;
  return `${formatTons(tons)} against ${formatTons(targetTons)}`;
}

/** The largest mix that fits, biggest ships first. */
export function fillFleet(available: ShipCounts, limitTons: number): ShipCounts {
  const filled = [...SHIP_KEYS]
    .sort((a, b) => SHIPS[b].tons - SHIPS[a].tons)
    .reduce(
      (sum, key) => {
        const count = Math.min(available[key], Math.floor(sum.room / SHIPS[key].tons));
        return { room: sum.room - count * SHIPS[key].tons, ships: { ...sum.ships, [key]: count } };
      },
      { room: limitTons, ships: NO_SHIPS },
    );
  return filled.ships;
}

/** Why this pick cannot be sent, or null. */
export function pickProblem(ships: ShipCounts, limitTons: number, minTons = 0): string | null {
  const tons = tonsOf(ships);
  if (tons === 0) return "Choose the ships to send.";
  if (tons > limitTons) return `${formatTons(tons - limitTons)} over the limit. Take some ships out.`;
  if (tons < minTons) return `Send at least ${formatTons(minTons)}.`;
  return null;
}

/** The next moment the server will have something new to say, or null. */
export function nextEventAt(state: FleetState, nowMs: number): number | null {
  const times = [
    ...state.orders.map((order) => order.completesAt),
    ...state.fleets.flatMap((fleet) => [fleet.arrivesAt, fleet.battleAt, fleet.returnsAt]),
    ...state.incoming.flatMap((attack) => [attack.arrivesAt, attack.battleAt]),
    ...state.holdings.flatMap((holding) => [holding.protectedUntil, holding.nextDefenceHour?.from ?? null]),
  ];
  const upcoming = times.flatMap((time) => (time ? [Date.parse(time)] : [])).filter((time) => time > nowMs);
  return upcoming.length > 0 ? Math.min(...upcoming) : null;
}
