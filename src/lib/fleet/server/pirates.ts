import { randomUUID } from "crypto";
import type { Db } from "@/lib/economy";
import { resolveBattle } from "@/lib/fleet/battle";
import { NO_SHIPS } from "@/lib/fleet/config";
import { applyLosses, newSeed, recordBattle } from "@/lib/fleet/server/battles";
import { holdingSpec } from "@/lib/fleet/server/holdings";
import { flyBack, passOver } from "@/lib/fleet/server/moves";
import { returnToPirates } from "@/lib/fleet/server/ownership";
import { besiegersDue, garrisonOf, piratesDue, type Site, type SiteFleet } from "@/lib/fleet/server/site";
import { arePiratesCarried, nextDefenceSlot, nextPirateAttack, pirateAttackTons, pirateFleet, piratesGoFirst } from "@/lib/fleet/rules";

export const piratesComing = (holdingKey: string, garrisonTons: number): number =>
  pirateAttackTons(garrisonTons, holdingSpec(holdingKey).pirateTons);

/** Are pirates due at `at` too, and either carried over from an earlier owner or larger than the besieger whose turn it is? */
export function piratesFightFirst(site: Site, besieger: SiteFleet, at: Date): boolean {
  const due = piratesDue(site.holding);
  if (!due || due > at) return false;
  if (site.holding.capturedAt && arePiratesCarried(site.holding.capturedAt, due)) return true;
  return piratesGoFirst(piratesComing(site.holding.key, garrisonOf(site)?.tons ?? 0), besieger.tons);
}

/** Pirates attack the owner's garrison as of `at`. Besiegers due by then wait for the next defence hour. The next attack is set from `now`, when this is settled. */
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
  if (landTaken && guards) await flyBack(tx, guards, at);
  const holding = landTaken
    ? await returnToPirates(tx, key, at)
    : await tx.holding.update({ where: { key }, data: { piratesAt: nextPirateAttack(site.holding, at, now) } });
  await passOver(tx, besiegersDue(site, at), nextDefenceSlot(holding, at));
}

/** A pilot's siege fought at `at`, so pirates due by then wait for the next defence hour. */
export async function holdPiratesBack(tx: Db, { holding }: Site, at: Date): Promise<void> {
  if (!holding.ownerId || !holding.piratesAt || holding.piratesAt > at) return;
  await tx.holding.update({ where: { key: holding.key }, data: { piratesAt: nextDefenceSlot(holding, at) } });
}
