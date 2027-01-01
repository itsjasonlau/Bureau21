import { randomUUID } from "crypto";
import type { Db } from "@/lib/economy";
import { resolveBattle } from "@/lib/fleet/battle";
import { NO_SHIPS } from "@/lib/fleet/config";
import { applyLosses, newSeed, recordBattle } from "@/lib/fleet/server/battles";
import { holdingSpec } from "@/lib/fleet/server/holdings";
import { flyBack } from "@/lib/fleet/server/moves";
import { returnToPirates } from "@/lib/fleet/server/ownership";
import { garrisonOf, type Site } from "@/lib/fleet/server/site";
import { nextDefenceSlot, nextPirateAttack, pirateAttackTons, pirateFleet } from "@/lib/fleet/rules";

/** What pirates send: a share of the garrison, or their usual strength when nobody is there. */
export const piratesComing = (holdingKey: string, garrisonTons: number): number =>
  garrisonTons > 0 ? pirateAttackTons(garrisonTons) : holdingSpec(holdingKey).pirateTons;

/** Pirates attack the owner's garrison as of `at`. The next attack is set from `now`, when this is settled. */
export async function pirateAttack(tx: Db, site: Site, at: Date, now: Date): Promise<void> {
  const { key } = site.holding;
  const garrison = garrisonOf(site);
  const id = randomUUID();
  const seed = newSeed();
  const attacker = pirateFleet(piratesComing(key, garrison?.tons ?? 0), seed);
  const outcome = resolveBattle({ attacker, defender: garrison?.ships ?? NO_SHIPS, seed });
  const landTaken = outcome.winner === "attacker";

  const guards = garrison && (await applyLosses(tx, id, garrison, outcome.defenderLost));
  await recordBattle(tx, { id, site, attackerId: null, outcome, seed, at, landTaken });
  if (!landTaken) {
    await tx.holding.update({ where: { key }, data: { piratesAt: nextPirateAttack(site.holding, at, now) } });
    return;
  }
  if (guards) await flyBack(tx, guards, at);
  await returnToPirates(tx, key, at);
}

/** A pilot's siege fought at `at`, so pirates due by then wait for the next defence hour. */
export async function holdPiratesBack(tx: Db, { holding }: Site, at: Date): Promise<void> {
  if (!holding.ownerId || !holding.piratesAt || holding.piratesAt > at) return;
  await tx.holding.update({ where: { key: holding.key }, data: { piratesAt: nextDefenceSlot(holding, at) } });
}
