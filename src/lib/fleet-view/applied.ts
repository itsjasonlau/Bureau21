import { RAIDS, SHIPS } from "@/lib/fleet/config";
import { SHIP_KEYS, type FleetCommandResponse, type FleetState, type RaidTier, type ShipCounts, type ShipKey } from "@/lib/fleet/types";

interface CommandBody {
  ore?: number;
  ship?: ShipKey;
  batches?: number;
  tier?: RaidTier;
  ships?: ShipCounts;
  holdingKey?: string;
  level?: number;
}

const sameShips = (a: ShipCounts, b: ShipCounts | undefined) => b !== undefined && SHIP_KEYS.every((key) => a[key] === b[key]);

function newIn<T extends { id: string }>(before: readonly T[], after: readonly T[]): T[] {
  const known = new Set(before.map((item) => item.id));
  return after.filter((item) => !known.has(item.id));
}

function isBuilt({ ship, batches = 0 }: CommandBody, before: FleetState, after: FleetState): boolean {
  if (!ship) return false;
  const spec = SHIPS[ship];
  const quantity = batches * spec.batch;
  const isQueued = newIn(before.orders, after.orders).some((order) => order.ship === ship && order.quantity === quantity);
  const isDelivered =
    before.alloy - after.alloy >= batches * spec.batchAlloy &&
    after.dockUsed - before.dockUsed >= quantity * spec.tons &&
    after.hangar[ship] - before.hangar[ship] >= quantity;
  return isQueued || isDelivered;
}

/**
 * For a command whose answer never came: the answer it would have had, if the
 * newer state shows that it went through. Null when there is no sign of it.
 */
export function appliedResponse(
  command: string,
  body: CommandBody,
  before: FleetState | null,
  after: FleetState,
): FleetCommandResponse | null {
  if (!before) return null;
  if (command === "raid") {
    const target = body.tier && RAIDS[body.tier].name;
    const battle = newIn(before.reports, after.reports).find(
      (report) => report.kind === "raid" && report.place === target && sameShips(report.attackerBefore, body.ships),
    );
    return battle ? { state: after, battle } : null;
  }
  const isApplied = {
    smelt: () => after.alloy - before.alloy >= (body.ore ?? Infinity) && after.capacity < before.capacity,
    "dock-upgrade": () => body.level !== undefined && (after.dockLevel ?? 0) > body.level,
    build: () => isBuilt(body, before, after),
    launch: () =>
      newIn(before.fleets, after.fleets).some((f) => f.holdingKey === body.holdingKey && sameShips(f.ships, body.ships)),
  }[command];
  return isApplied?.() ? { state: after } : null;
}
