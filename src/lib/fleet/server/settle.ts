import type { Prisma } from "@prisma/client";
import { EconomyError, type Db } from "@/lib/economy";
import { NO_SHIPS } from "@/lib/fleet/config";
import { RaceLostError, fleetTx, isLockTimeout, isMissingTable, lockYards } from "@/lib/fleet/server/db";
import { LIMITS } from "@/lib/fleet/server/limits";
import { settleHolding } from "@/lib/fleet/server/settle-holding";
import { addToHangar, recordShips, toCounts } from "@/lib/fleet/server/store";
import { isMissingSchema } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";

const dueAtHoldings = (now: Date): Prisma.FleetWhereInput => ({
  OR: [
    { status: "travelling", arrivesAt: { lte: now } },
    { status: "sieging", battleAt: { lte: now } },
  ],
});

const shouldStop = (error: unknown): boolean =>
  error instanceof EconomyError || isMissingSchema(error) || isMissingTable(error) || isLockTimeout(error);

/** Settle due holdings within the request's budget. One broken holding does not stop the others. */
async function settleDueHoldings(): Promise<void> {
  const due = await prisma.fleet.findMany({
    where: dueAtHoldings(new Date()),
    distinct: ["holdingKey"],
    orderBy: { arrivesAt: "asc" },
    select: { holdingKey: true },
  });
  let queue = due.map((fleet) => fleet.holdingKey);
  for (let used = 0; used < LIMITS.SETTLE_TX_PER_REQUEST && queue.length > 0; used += 1) {
    const [key, ...rest] = queue;
    try {
      queue = (await settleHolding(key)) ? rest : [...rest, key];
    } catch (error) {
      if (shouldStop(error)) throw error;
      console.error("[fleet] could not settle holding", { key, error });
      queue = rest;
    }
  }
}

/** Is anything overdue at the target, on the pilot's land, or for the pilot's fleets? */
export async function hasUnsettled(tx: Db, pilotId: string, holdingKey: string | null, now: Date): Promise<boolean> {
  const owned = await tx.holding.findMany({ where: { ownerId: pilotId }, select: { key: true } });
  const keys = [...owned.map((holding) => holding.key), ...(holdingKey ? [holdingKey] : [])];
  const fleet = await tx.fleet.findFirst({
    where: { AND: [dueAtHoldings(now), { OR: [{ pilotId }, { holdingKey: { in: keys } }] }] },
    select: { id: true },
  });
  return fleet !== null;
}

const dueReturns = (pilotId: string, now: Date) => ({ pilotId, status: "returning", returnsAt: { lte: now } });
const dueOrders = (pilotId: string, now: Date) => ({ pilotId, deliveredAt: null, completesAt: { lte: now } });

/** Dock fleets that are back and ships that are built. Needs the pilot's Shipyard lock. */
export async function settleYard(tx: Db, pilotId: string, now: Date): Promise<void> {
  const fleets = await tx.fleet.findMany({
    where: dueReturns(pilotId, now), orderBy: [{ returnsAt: "asc" }, { id: "asc" }], include: { stacks: true },
  });
  for (const fleet of fleets) {
    await addToHangar(tx, pilotId, toCounts(fleet.stacks));
    const landed = await tx.fleet.deleteMany({ where: { id: fleet.id, status: "returning" } });
    if (landed.count !== 1) throw new RaceLostError("fleet landing");
  }

  const orders = await tx.shipOrder.findMany({
    where: dueOrders(pilotId, now), orderBy: [{ completesAt: "asc" }, { id: "asc" }],
  });
  for (const order of orders) {
    const ships = { ...NO_SHIPS, [order.shipKey]: order.quantity };
    const delivered = await tx.shipOrder.updateMany({
      where: { id: order.id, deliveredAt: null }, data: { deliveredAt: order.completesAt },
    });
    if (delivered.count !== 1) throw new RaceLostError("order delivery");
    await addToHangar(tx, pilotId, ships);
    await recordShips(tx, { pilotId, kind: "build", refId: order.id, ships, sign: 1 });
  }
}

async function settleDueYard(pilotId: string): Promise<void> {
  const now = new Date();
  const [fleet, order] = await Promise.all([
    prisma.fleet.findFirst({ where: dueReturns(pilotId, now), select: { id: true } }),
    prisma.shipOrder.findFirst({ where: dueOrders(pilotId, now), select: { id: true } }),
  ]);
  if (!fleet && !order) return;
  await fleetTx(async (tx) => {
    await lockYards(tx, [pilotId]);
    await settleYard(tx, pilotId, new Date());
  });
}

/** All holdings first, then this pilot's builds and returning fleets. */
export async function settleFor(pilotId: string): Promise<void> {
  await settleDueHoldings();
  await settleDueYard(pilotId);
}
