import { Prisma, type Holding } from "@prisma/client";
import { economyTx, type Db } from "@/lib/economy";
import { YARD } from "@/lib/fleet/config";
import { LIMITS } from "@/lib/fleet/server/limits";
import { prisma } from "@/lib/prisma";

const RETRY_PRISMA_CODES = new Set(["P2002", "P2003", "P2025", "P2034"]);
const DEADLOCK = "40P01";
const SERIALIZATION = "40001";
const LOCK_TIMEOUT = "55P03";
const MISSING_TABLE = "42P01";
const RETRY_DELAY_MS = 25;

/** A guarded write matched no row. The transaction is rolled back and tried again. */
export class RaceLostError extends Error {
  constructor(what: string) {
    super(`Race lost: ${what}`);
    this.name = "RaceLostError";
  }
}

/** The Postgres error code, wherever Prisma put it. */
export function sqlState(error: unknown): string | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return typeof error.meta?.code === "string" ? error.meta.code : null;
  }
  if (!(error instanceof Prisma.PrismaClientUnknownRequestError)) return null;
  return error.message.match(/\b(40P01|40001|55P03|42P01)\b/)?.[1] ?? null;
}

export function isRetryable(error: unknown): boolean {
  if (error instanceof RaceLostError) return true;
  const state = sqlState(error);
  if (state === DEADLOCK || state === SERIALIZATION) return true;
  return error instanceof Prisma.PrismaClientKnownRequestError && RETRY_PRISMA_CODES.has(error.code);
}

export const isLockTimeout = (error: unknown): boolean => sqlState(error) === LOCK_TIMEOUT;
export const isMissingTable = (error: unknown): boolean => sqlState(error) === MISSING_TABLE;

const pause = (attempt: number) =>
  new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt * (1 + Math.random())));

/** One fleet transaction. Lost races run again from the start, so `fn` must only touch the database. */
export async function fleetTx<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await economyTx(async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '4s'`;
        return fn(tx);
      });
    } catch (error) {
      if (attempt >= LIMITS.TX_ATTEMPTS || !isRetryable(error)) throw error;
      await pause(attempt);
    }
  }
}

/** First lock in the order. A transaction locks at most one holding. */
export async function lockHolding(tx: Db, key: string): Promise<Holding> {
  const lock = () => tx.$queryRaw<unknown[]>`SELECT "key" FROM "Holding" WHERE "key" = ${key} FOR UPDATE`;
  if ((await lock()).length === 0) {
    await tx.holding.createMany({ data: [{ key }], skipDuplicates: true });
    await lock();
  }
  return tx.holding.findUniqueOrThrow({ where: { key } });
}

/** Second lock. Call once per transaction with every pilot involved, so the order is always the same. */
export async function lockYards(tx: Db, pilotIds: readonly string[]): Promise<void> {
  if (pilotIds.length === 0) return;
  await tx.$queryRaw`
    SELECT "pilotId" FROM "Shipyard" WHERE "pilotId" IN (${Prisma.join([...new Set(pilotIds)])})
    ORDER BY "pilotId" FOR UPDATE`;
}

/** Last lock. Leaves foreign key checks from other transactions free to pass. */
export async function lockPilot(tx: Db, pilotId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "PilotState" WHERE "id" = ${pilotId} FOR NO KEY UPDATE`;
}

export async function ensureYard(pilotId: string): Promise<void> {
  const yard = await prisma.shipyard.findUnique({ where: { pilotId }, select: { pilotId: true } });
  if (yard) return;
  await prisma.shipyard.createMany({
    data: [{ pilotId, capacity: YARD.CAPACITY_START, capacityAt: new Date() }],
    skipDuplicates: true,
  });
}
