import type { Prisma } from "@prisma/client";
import type { Db } from "@/lib/economy";
import { NO_SHIPS } from "@/lib/fleet/config";
import { RaceLostError, fleetTx, isBusy, isMissingTable, tryLockYard } from "@/lib/fleet/server/db";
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

/** Land whose owner has pirates due. */
const piratesDueAt = (now: Date): Prisma.HoldingWhereInput => ({ ownerId: { not: null }, piratesAt: { lte: now } });

const isMissing = (error: unknown): boolean => isMissingSchema(error) || isMissingTable(error);

/** Holdings this server failed to settle, and when it may try them again. */
const brokenUntil = new Map<string, number>();

function brokenKeys(): string[] {
  const now = Date.now();
  for (const [key, until] of brokenUntil) if (until <= now) brokenUntil.delete(key);
  return [...brokenUntil.keys()];
}

/** Did this server fail to settle the holding for another reason than being busy? */
export const isBroken = (key: string): boolean => (brokenUntil.get(key) ?? 0) > Date.now();

/** A busy holding is only skipped for now. A broken one is left alone for a while. */
function setAside(key: string, error: unknown): void {
  if (!isBusy(error)) brokenUntil.set(key, Date.now() + LIMITS.BROKEN_HOLDING_MS);
  console.error("[fleet] could not settle holding", { key, error });
}

/** Holdings the pilot owns or has a fleet at. */
async function touchedKeys(db: Db, pilotId: string): Promise<string[]> {
  const owned = await db.holding.findMany({ where: { ownerId: pilotId }, select: { key: true } });
  const fleets = await db.fleet.findMany({
    where: { pilotId, status: { not: "returning" } }, distinct: ["holdingKey"], select: { holdingKey: true },
  });
  return [...new Set([...owned.map((holding) => holding.key), ...fleets.map((fleet) => fleet.holdingKey)])];
}

async function dueKeys(broken: readonly string[]): Promise<string[]> {
  const now = new Date();
  const fleets = await prisma.fleet.findMany({
    where: { AND: [dueAtHoldings(now), { holdingKey: { notIn: [...broken] } }] },
    distinct: ["holdingKey"],
    orderBy: { arrivesAt: "asc" },
    select: { holdingKey: true },
  });
  const raided = await prisma.holding.findMany({
    where: { AND: [piratesDueAt(now), { key: { notIn: [...broken] } }] }, orderBy: { piratesAt: "asc" }, select: { key: true },
  });
  return [...new Set([...fleets.map((fleet) => fleet.holdingKey), ...raided.map((holding) => holding.key)])];
}

/**
 * Settle due holdings within the request's budget, waiting only for the keys in
 * `waitFor`, which go first. Returns the keys that were set aside.
 */
async function settleDueHoldings(waitFor: readonly string[], target: string | null): Promise<string[]> {
  const broken = brokenKeys();
  const keys = await dueKeys(broken);
  let queue = [...keys.filter((key) => waitFor.includes(key)), ...keys.filter((key) => !waitFor.includes(key))];
  let asideKeys = broken;
  for (let used = 0; used < LIMITS.SETTLE_TX_PER_REQUEST && queue.length > 0; used += 1) {
    const [key, ...rest] = queue;
    try {
      queue = (await settleHolding(key, waitFor.includes(key))) ? rest : [...rest, key];
    } catch (error) {
      if (isMissing(error) || (key === target && isBusy(error))) throw error;
      setAside(key, error);
      asideKeys = [...asideKeys, key];
      queue = rest;
    }
  }
  return asideKeys;
}

/** Is anything overdue at the target, or anywhere else the pilot is that was not set aside? */
export async function hasUnsettled(
  tx: Db,
  input: { pilotId: string; target: string | null; aside: readonly string[]; now: Date },
): Promise<boolean> {
  const { pilotId, target, aside, now } = input;
  const elsewhere = (await touchedKeys(tx, pilotId)).filter((key) => !aside.includes(key));
  const keys = [...elsewhere, ...(target ? [target] : [])];
  const fleet = await tx.fleet.findFirst({
    where: { AND: [dueAtHoldings(now), { holdingKey: { in: keys } }] }, select: { id: true },
  });
  if (fleet) return true;
  const raided = await tx.holding.findFirst({
    where: { AND: [piratesDueAt(now), { key: { in: keys } }] }, select: { key: true },
  });
  return raided !== null;
}

/** The pilot's own land that may already be lost, and since when. */
export async function overdueLand(db: Db, pilotId: string, now: Date): Promise<Map<string, Date>> {
  const holdings = await db.holding.findMany({ where: { ownerId: pilotId }, select: { key: true, piratesAt: true } });
  const fleets = await db.fleet.findMany({
    where: { AND: [dueAtHoldings(now), { purpose: "attack", holdingKey: { in: holdings.map((holding) => holding.key) } }] },
    select: { holdingKey: true, arrivesAt: true, battleAt: true },
  });
  return new Map(holdings.flatMap(({ key, piratesAt }) => {
    const due = [piratesAt, ...fleets.filter((fleet) => fleet.holdingKey === key).map((fleet) => fleet.battleAt ?? fleet.arrivesAt)]
      .flatMap((date) => (date && date <= now ? [date.getTime()] : []));
    return due.length > 0 ? [[key, new Date(Math.min(...due))] as const] : [];
  }));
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
    if (await tryLockYard(tx, pilotId)) await settleYard(tx, pilotId, new Date());
  });
}

/** For a read: settle a bounded amount and never wait for a holding or yard someone else is working on. */
export async function settleForRead(pilotId: string): Promise<void> {
  await settleDueHoldings([], null);
  await settleDueYard(pilotId);
}

/** Before a command: wait for every holding the pilot is at. The command settles its own yard. */
export async function settleForCommand(pilotId: string, target: string | null): Promise<string[]> {
  const waitFor = [...(await touchedKeys(prisma, pilotId)), ...(target ? [target] : [])];
  return settleDueHoldings(waitFor, target);
}
