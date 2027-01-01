import type { Prisma } from "@prisma/client";
import { EconomyError, type Db } from "@/lib/economy";
import { NO_SHIPS } from "@/lib/fleet/config";
import { lockPilot, RaceLostError } from "@/lib/fleet/server/db";
import { SHIP_KEYS, type ShipCounts, type ShipKey } from "@/lib/fleet/types";
import { creditsHeadroom } from "@/lib/int32";

/**
 * Writes to ships, alloy and rewards. Callers hold the pilot's Shipyard lock.
 * In the ledger a pilot's ships are the hangar plus every fleet, so moving
 * ships between the two is not a ledger change.
 */

interface Stack { shipKey: string; quantity: number }

export function toCounts(stacks: readonly Stack[]): ShipCounts {
  const of = (key: ShipKey) => stacks.find((stack) => stack.shipKey === key)?.quantity ?? 0;
  return SHIP_KEYS.reduce((counts, key) => ({ ...counts, [key]: of(key) }), NO_SHIPS);
}

export function toStacks(ships: ShipCounts): { shipKey: ShipKey; quantity: number }[] {
  return SHIP_KEYS.filter((key) => ships[key] > 0).map((shipKey) => ({ shipKey, quantity: ships[shipKey] }));
}

export async function takeFromHangar(tx: Db, pilotId: string, ships: ShipCounts): Promise<void> {
  for (const { shipKey, quantity } of toStacks(ships)) {
    const taken = await tx.hangarStack.updateMany({
      where: { pilotId, shipKey, quantity: { gte: quantity } },
      data: { quantity: { decrement: quantity } },
    });
    if (taken.count !== 1) throw new EconomyError("You do not have those ships docked.");
  }
}

export async function addToHangar(tx: Db, pilotId: string, ships: ShipCounts): Promise<void> {
  for (const { shipKey, quantity } of toStacks(ships)) {
    await tx.hangarStack.upsert({
      where: { pilotId_shipKey: { pilotId, shipKey } },
      create: { pilotId, shipKey, quantity },
      update: { quantity: { increment: quantity } },
    });
  }
}

export async function addToFleet(tx: Db, fleetId: string, ships: ShipCounts): Promise<void> {
  for (const { shipKey, quantity } of toStacks(ships)) {
    await tx.fleetStack.upsert({
      where: { fleetId_shipKey: { fleetId, shipKey } },
      create: { fleetId, shipKey, quantity },
      update: { quantity: { increment: quantity } },
    });
  }
}

export async function removeFromFleet(tx: Db, fleetId: string, ships: ShipCounts): Promise<void> {
  for (const { shipKey, quantity } of toStacks(ships)) {
    const removed = await tx.fleetStack.updateMany({
      where: { fleetId, shipKey, quantity: { gte: quantity } },
      data: { quantity: { decrement: quantity } },
    });
    if (removed.count !== 1) throw new RaceLostError("fleet losses");
  }
}

interface ShipChange { pilotId: string; kind: "build" | "loss"; refId: string; ships: ShipCounts; sign: 1 | -1 }

export async function recordShips(tx: Db, change: ShipChange): Promise<void> {
  const { pilotId, kind, refId, ships, sign } = change;
  const data = toStacks(ships).map(({ shipKey, quantity }) => ({
    pilotId, kind, refId, itemKey: shipKey, delta: sign * quantity,
    uniqueKey: `${kind}:${refId}:${pilotId}:${shipKey}`,
  }));
  if (data.length > 0) await tx.fleetLedger.createMany({ data });
}

type AlloyGain = "salvage" | "prize";

export async function recordAlloy(
  tx: Db,
  row: { pilotId: string; kind: "smelt" | "spend" | AlloyGain; refId: string; delta: number },
): Promise<void> {
  if (row.delta === 0) return;
  await tx.fleetLedger.create({
    data: { ...row, itemKey: "alloy", uniqueKey: `${row.kind}:${row.refId}:${row.pilotId}:alloy` },
  });
}

/** Returns what was really added after the Int32 cap. */
export async function grantAlloy(
  tx: Db,
  gain: { pilotId: string; kind: AlloyGain; battleId: string; amount: number },
): Promise<number> {
  const { pilotId, kind, battleId, amount } = gain;
  const yard = await tx.shipyard.findUnique({ where: { pilotId }, select: { alloy: true } });
  const alloy = yard ? creditsHeadroom(yard.alloy, amount) : 0;
  if (alloy === 0) return 0;
  await tx.shipyard.update({ where: { pilotId }, data: { alloy: { increment: alloy } } });
  await recordAlloy(tx, { pilotId, kind, refId: battleId, delta: alloy });
  return alloy;
}

/** Returns what was really paid after the Int32 cap. */
export async function grantRewards(
  tx: Db,
  pilotId: string,
  reward: { credits: number; ore: number },
): Promise<{ credits: number; ore: number }> {
  await lockPilot(tx, pilotId);
  const pilot = await tx.pilotState.findUniqueOrThrow({ where: { id: pilotId }, select: { credits: true, ore: true } });
  const paid = { credits: creditsHeadroom(pilot.credits, reward.credits), ore: creditsHeadroom(pilot.ore, reward.ore) };
  const data: Prisma.PilotStateUpdateInput = { credits: { increment: paid.credits }, ore: { increment: paid.ore } };
  await tx.pilotState.update({ where: { id: pilotId }, data, select: { id: true } });
  return paid;
}

/* Request keys: a zero ledger row remembers what a key already did. */

export type RequestKind = "smelt" | "build" | "raid" | "launch" | "dock";
const requestUniqueKey = (pilotId: string, requestKey: string) => `request:${pilotId}:${requestKey}`;

/** What this key already produced, or null the first time. */
export async function findRequest(tx: Db, pilotId: string, kind: RequestKind, requestKey: string): Promise<string | null> {
  const row = await tx.fleetLedger.findUnique({ where: { uniqueKey: requestUniqueKey(pilotId, requestKey) } });
  if (!row) return null;
  if (row.kind !== `request-${kind}`) throw new EconomyError("That request was already used for another order.", 409);
  return row.refId;
}

export async function rememberRequest(
  tx: Db,
  request: { pilotId: string; kind: RequestKind; requestKey: string; refId: string },
): Promise<void> {
  const { pilotId, kind, requestKey, refId } = request;
  await tx.fleetLedger.create({
    data: {
      pilotId, kind: `request-${kind}`, itemKey: "request", delta: 0, refId,
      uniqueKey: requestUniqueKey(pilotId, requestKey),
    },
  });
}
