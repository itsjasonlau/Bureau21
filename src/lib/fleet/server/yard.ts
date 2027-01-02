import { EconomyError, guardedPilotUpdate, type Db } from "@/lib/economy";
import { NO_SHIPS, YARD } from "@/lib/fleet/config";
import { yardCommand, type Commander } from "@/lib/fleet/server/command";
import { RaceLostError } from "@/lib/fleet/server/db";
import { perksOf, type Perks } from "@/lib/fleet/server/holdings";
import { findRequest, recordAlloy, rememberRequest, toCounts } from "@/lib/fleet/server/store";
import { accrueCapacity, orderCost, tonsOf } from "@/lib/fleet/rules";
import { landForSmelting } from "@/lib/fleet/server/yard-land";
import type { ShipKey } from "@/lib/fleet/types";
import { INT32_MAX } from "@/lib/int32";

export async function loadPerks(tx: Db, pilotId: string): Promise<Perks> {
  const owned = await tx.holding.findMany({ where: { ownerId: pilotId }, select: { key: true } });
  const yard = await tx.shipyard.findUniqueOrThrow({ where: { pilotId }, select: { dockLevel: true } });
  return perksOf(owned.map((holding) => holding.key), yard.dockLevel);
}

export async function smelt(who: Commander, input: { ore: number; requestKey: string }): Promise<void> {
  await yardCommand(who, async ({ tx, now, pilotId, userId }) => {
    if (await findRequest(tx, pilotId, "smelt", input.requestKey)) return;
    const yard = await tx.shipyard.findUniqueOrThrow({ where: { pilotId } });
    const ready = accrueCapacity(yard, await landForSmelting(tx, pilotId, yard.capacityAt, now), now);
    if (input.ore > ready.capacity) {
      throw new EconomyError(`The yard can smelt ${ready.capacity} ore right now.`);
    }
    if (yard.alloy > INT32_MAX - input.ore) throw new EconomyError("Your alloy store is full.");

    const smelted = await tx.shipyard.updateMany({
      where: { pilotId, capacity: yard.capacity, capacityPart: yard.capacityPart, capacityAt: yard.capacityAt },
      data: {
        capacity: ready.capacity - input.ore, capacityPart: ready.capacityPart, capacityAt: ready.capacityAt,
        alloy: { increment: input.ore },
      },
    });
    if (smelted.count !== 1) throw new RaceLostError("yard capacity");
    const refId = `${pilotId}:${input.requestKey}`;
    await recordAlloy(tx, { pilotId, kind: "smelt", refId, delta: input.ore });
    await rememberRequest(tx, { pilotId, kind: "smelt", requestKey: input.requestKey, refId });
    const paid = await guardedPilotUpdate(tx, userId, { ore: { gte: input.ore } }, { ore: { decrement: input.ore } });
    if (!paid) throw new EconomyError("You do not have that much ore.");
  });
}

/** Order rows are never removed while the pilot exists. To act on this, hold the Shipyard lock. */
export async function hasNeverOrdered(db: Db, pilotId: string): Promise<boolean> {
  return (await db.shipOrder.findFirst({ where: { pilotId }, select: { id: true } })) === null;
}

/** Tons taken up by docked ships, ships being built and ships away. */
async function dockTons(tx: Db, pilotId: string, openOrders: readonly { shipKey: string; quantity: number }[]) {
  const hangar = await tx.hangarStack.findMany({ where: { pilotId } });
  const away = await tx.fleetStack.findMany({ where: { fleet: { pilotId } } });
  return [...hangar, ...away, ...openOrders].reduce((sum, stack) => sum + tonsOf(toCounts([stack])), 0);
}

export async function build(
  who: Commander,
  input: { ship: ShipKey; batches: number; requestKey: string },
): Promise<void> {
  await yardCommand(who, async ({ tx, now, pilotId, userId }) => {
    if (await findRequest(tx, pilotId, "build", input.requestKey)) return;
    const perks = await loadPerks(tx, pilotId);
    const cost = orderCost(input.ship, input.batches, perks.creditsPerAlloy, await hasNeverOrdered(tx, pilotId));
    const open = await tx.shipOrder.findMany({ where: { pilotId, deliveredAt: null } });
    if (open.length >= YARD.MAX_OPEN_ORDERS) {
      throw new EconomyError(`The yard is full. It can hold ${YARD.MAX_OPEN_ORDERS} orders at a time.`);
    }
    const ordered = tonsOf({ ...NO_SHIPS, [input.ship]: cost.quantity });
    if ((await dockTons(tx, pilotId, open)) + ordered > perks.dockMax) {
      throw new EconomyError("Your docks do not have room for that many ships.");
    }

    const spent = await tx.shipyard.updateMany({
      where: { pilotId, alloy: { gte: cost.alloy } }, data: { alloy: { decrement: cost.alloy } },
    });
    if (spent.count !== 1) throw new EconomyError(`You need ${cost.alloy} alloy for that order.`);
    const startsAt = new Date(Math.max(now.getTime(), ...open.map((order) => order.completesAt.getTime())));
    const order = await tx.shipOrder.create({
      data: {
        pilotId, shipKey: input.ship, quantity: cost.quantity, alloySpent: cost.alloy, creditSpent: cost.credits,
        startsAt, completesAt: new Date(startsAt.getTime() + cost.buildMs),
      },
    });
    await recordAlloy(tx, { pilotId, kind: "spend", refId: order.id, delta: -cost.alloy });
    await rememberRequest(tx, { pilotId, kind: "build", requestKey: input.requestKey, refId: order.id });
    const paid = await guardedPilotUpdate(
      tx, userId, { credits: { gte: cost.credits } }, { credits: { decrement: cost.credits } },
    );
    if (!paid) throw new EconomyError(`You need ${cost.credits} credits for that order.`);
  });
}
