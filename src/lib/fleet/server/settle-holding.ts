import type { Db } from "@/lib/economy";
import { RaceLostError, fleetTx, lockHolding, lockYards, tryLockHolding } from "@/lib/fleet/server/db";
import { fightForHolding } from "@/lib/fleet/server/invasion";
import { LIMITS } from "@/lib/fleet/server/limits";
import { flyBack, joinGarrison } from "@/lib/fleet/server/moves";
import { pirateAttack, piratesFightFirst } from "@/lib/fleet/server/pirates";
import {
  besiegersDue, garrisonOf, loadSite, nextEvent, pilotsInvolved, type Site, type SiteEvent, type SiteFleet,
} from "@/lib/fleet/server/site";
import { battleTimeFor, pickBesieger } from "@/lib/fleet/rules";

async function arrive(tx: Db, site: Site, fleet: SiteFleet, at: Date, now: Date): Promise<void> {
  const { holding } = site;
  if (holding.ownerId === fleet.pilotId) {
    await joinGarrison(tx, garrisonOf(site), fleet, at);
    return;
  }
  if (fleet.purpose === "garrison") return flyBack(tx, fleet, at);
  if (!holding.ownerId) return fightForHolding(tx, site, fleet, at, now);
  const siege = await tx.fleet.updateMany({
    where: { id: fleet.id, status: "travelling" },
    data: { status: "sieging", battleAt: battleTimeFor(holding, at) },
  });
  if (siege.count !== 1) throw new RaceLostError("fleet arriving");
}

async function battle(tx: Db, site: Site, at: Date, now: Date): Promise<void> {
  const ready = besiegersDue(site, at);
  const own = ready.find((fleet) => fleet.pilotId === site.holding.ownerId);
  // Nobody fights their own garrison. The rest are settled as the next event.
  if (own) {
    await joinGarrison(tx, garrisonOf(site), own, at);
    return;
  }
  const besieger = pickBesieger(ready);
  await (piratesFightFirst(site, besieger, at) ? pirateAttack(tx, site, at, now) : fightForHolding(tx, site, besieger, at, now));
}

function applyEvent(tx: Db, site: Site, event: SiteEvent, now: Date): Promise<void> {
  if (event.kind === "arrival") return arrive(tx, site, event.fleet, event.at, now);
  return event.kind === "pirates" ? pirateAttack(tx, site, event.at, now) : battle(tx, site, event.at, now);
}

/**
 * Settle what is due at one holding, oldest first, each as of its own due time.
 * Returns false when more is left than one transaction may do. Without `wait`, a
 * holding that another request is working on is left to that request.
 */
export function settleHolding(key: string, wait: boolean): Promise<boolean> {
  return fleetTx(async (tx) => {
    if (!(await (wait ? lockHolding(tx, key) : tryLockHolding(tx, key)))) return true;
    const now = new Date();
    const first = await loadSite(tx, key);
    if (!nextEvent(first, now)) return true;
    await lockYards(tx, pilotsInvolved(first, now));

    for (let done = 0; done < LIMITS.EVENTS_PER_TX; done += 1) {
      const site = await loadSite(tx, key);
      const event = nextEvent(site, now);
      if (!event) return true;
      await applyEvent(tx, site, event, now);
    }
    return nextEvent(await loadSite(tx, key), now) === null;
  });
}
