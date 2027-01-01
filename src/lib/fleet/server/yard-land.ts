import { EconomyError, type Db } from "@/lib/economy";
import { landSince } from "@/lib/fleet/server/ownership";
import { isBroken, overdueLand } from "@/lib/fleet/server/settle";
import type { LandTenure } from "@/lib/fleet/rules";

/**
 * The land that earns a pilot capacity. A place with something overdue may
 * already be lost, so it stops counting from then until it is settled.
 */
async function countedLand(db: Db, pilotId: string, since: Date, overdue: ReadonlyMap<string, Date>): Promise<LandTenure[]> {
  const land = await landSince(db, pilotId, since);
  return land.map(({ holdingKey, startsAt, endsAt }) => ({ startsAt, endsAt: endsAt ?? overdue.get(holdingKey) ?? null }));
}

/** For the screen. */
export async function landForReading(db: Db, pilotId: string, since: Date, now: Date): Promise<LandTenure[]> {
  return countedLand(db, pilotId, since, await overdueLand(db, pilotId, now));
}

/**
 * For spending capacity. A busy place is worth waiting for. A broken one could
 * stay broken, so its owner carries on without its share.
 */
export async function landForSmelting(tx: Db, pilotId: string, since: Date, now: Date): Promise<LandTenure[]> {
  const overdue = await overdueLand(tx, pilotId, now);
  if ([...overdue.keys()].some((key) => !isBroken(key))) {
    throw new EconomyError("A battle over your land is still being settled. Try again in a moment.", 503);
  }
  return countedLand(tx, pilotId, since, overdue);
}
