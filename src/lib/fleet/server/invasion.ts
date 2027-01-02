import { randomUUID } from "crypto";
import type { Db } from "@/lib/economy";
import { resolveBattle } from "@/lib/fleet/battle";
import { LAND, NO_SHIPS } from "@/lib/fleet/config";
import { applyLosses, newSeed, recordBattle } from "@/lib/fleet/server/battles";
import { holdingSpec } from "@/lib/fleet/server/holdings";
import { flyBack, joinGarrison, passOver } from "@/lib/fleet/server/moves";
import { giveLand } from "@/lib/fleet/server/ownership";
import { holdPiratesBack } from "@/lib/fleet/server/pirates";
import { besiegersDue, besiegersOf, garrisonOf, piratesDue, type Site, type SiteFleet } from "@/lib/fleet/server/site";
import { battleTimeFor, nextDefenceSlot, pirateFleet, tonsOf } from "@/lib/fleet/rules";

/** The fleet becomes the garrison. Other besiegers wait for the new protection to end. */
async function capture(
  tx: Db,
  input: { site: Site; fleet: SiteFleet; others: readonly SiteFleet[]; at: Date; now: Date; beatenTons: number },
): Promise<void> {
  const { site, fleet, others, at, now, beatenTons } = input;
  const protectionMs = beatenTons >= LAND.MIN_ATTACK_TONS ? LAND.PROTECTION_MS : LAND.PROTECTION_UNDEFENDED_MS;
  const holding = await giveLand(tx, {
    holdingKey: site.holding.key, pilotId: fleet.pilotId, at, protectedUntil: new Date(at.getTime() + protectionMs), now,
    piratesDue: piratesDue(site.holding),
  });
  let garrison = await joinGarrison(tx, null, fleet, at);
  for (const own of others.filter((other) => other.pilotId === fleet.pilotId)) {
    garrison = await joinGarrison(tx, garrison, own, at);
  }
  await passOver(tx, others.filter((other) => other.pilotId !== fleet.pilotId), battleTimeFor(holding, at));
}

/** One fight for the holding as of `at`, settled at `now`, against its garrison or the pirates who hold it. */
export async function fightForHolding(tx: Db, site: Site, fleet: SiteFleet, at: Date, now: Date): Promise<void> {
  const id = randomUUID();
  const seed = newSeed();
  const garrison = garrisonOf(site);
  const defender = site.holding.ownerId
    ? (garrison?.ships ?? NO_SHIPS)
    : pirateFleet(holdingSpec(site.holding.key).pirateTons, seed);
  const outcome = resolveBattle({ attacker: fleet.ships, defender, seed });

  // Launches keep everyone within the limit. This holds the line if the limit is ever lowered.
  const owned = await tx.holding.count({ where: { ownerId: fleet.pilotId } });
  const survivors = await applyLosses(tx, id, fleet, outcome.attackerLost);
  const guards = garrison && (await applyLosses(tx, id, garrison, outcome.defenderLost));
  const landTaken = outcome.winner === "attacker" && survivors !== null && owned < LAND.MAX_HOLDINGS;
  await recordBattle(tx, { id, site, attackerId: fleet.pilotId, outcome, seed, at, landTaken });

  const others = besiegersOf(site).filter((other) => other.id !== fleet.id);
  if (landTaken) {
    if (guards) await flyBack(tx, guards, at);
    await capture(tx, { site, fleet: survivors, others, at, now, beatenTons: tonsOf(defender) });
    return;
  }
  await holdPiratesBack(tx, site, at);
  if (survivors) await flyBack(tx, survivors, at);
  const waiting = besiegersDue(site, at).filter((other) => other.id !== fleet.id);
  if (waiting.length > 0) await passOver(tx, waiting, nextDefenceSlot(site.holding, at));
}
