import type { Holding } from "@prisma/client";
import type { Db } from "@/lib/economy";
import { LAND } from "@/lib/fleet/config";
import { carriedPirateAttack, nextPirateAttack, type LandTenure } from "@/lib/fleet/rules";

/**
 * The only writes that change who holds land. Each also writes the land history
 * that yard capacity is worked out from. Callers hold the Holding lock and the
 * Shipyard locks of the old and the new owner.
 */

const START_HOURS = {
  defenceHour: LAND.DEFAULT_DEFENCE_HOUR, pendingDefenceHour: null, pendingDefenceHourAt: null,
} as const;

async function endTenure(tx: Db, holdingKey: string, at: Date): Promise<void> {
  await tx.landTenure.updateMany({ where: { holdingKey, endsAt: null }, data: { endsAt: at } });
}

/** `now` is when this is being settled, which can be long after `at`. `piratesDue` is set when the land is taken from a player. */
export async function giveLand(
  tx: Db,
  input: { holdingKey: string; pilotId: string; at: Date; protectedUntil: Date; now: Date; piratesDue: Date | null },
): Promise<Holding> {
  const { holdingKey, pilotId, at, protectedUntil, now, piratesDue } = input;
  const hours = { ...START_HOURS, protectedUntil };
  await endTenure(tx, holdingKey, at);
  await tx.landTenure.create({ data: { holdingKey, pilotId, startsAt: at } });
  return tx.holding.update({
    where: { key: holdingKey },
    data: {
      ...START_HOURS, ownerId: pilotId, capturedAt: at, protectedUntil, oreClaimedAt: at,
      piratesAt: piratesDue ? carriedPirateAttack(hours, piratesDue, now) : nextPirateAttack(hours, at, now),
    },
  });
}

export async function returnToPirates(tx: Db, holdingKey: string, at: Date): Promise<Holding> {
  await endTenure(tx, holdingKey, at);
  return tx.holding.update({
    where: { key: holdingKey },
    data: { ...START_HOURS, ownerId: null, capturedAt: null, protectedUntil: null, oreClaimedAt: null, piratesAt: null },
  });
}

/** The land a pilot has held since `since`. */
export function landSince(db: Db, pilotId: string, since: Date): Promise<(LandTenure & { holdingKey: string })[]> {
  return db.landTenure.findMany({
    where: { pilotId, OR: [{ endsAt: null }, { endsAt: { gt: since } }] },
    select: { holdingKey: true, startsAt: true, endsAt: true },
  });
}
