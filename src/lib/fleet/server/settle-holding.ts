import type { Db } from "@/lib/economy";
import { LAND } from "@/lib/fleet/config";
import { RaceLostError, fleetTx, lockHolding, lockYards } from "@/lib/fleet/server/db";
import { fightForHolding } from "@/lib/fleet/server/invasion";
import { LIMITS } from "@/lib/fleet/server/limits";
import { flyBack } from "@/lib/fleet/server/moves";
import {
  besiegersOf, garrisonOf, loadSite, nextEvent, pilotsInvolved, type Site, type SiteEvent, type SiteFleet,
} from "@/lib/fleet/server/site";
import { addToFleet } from "@/lib/fleet/server/store";
import { battleTimeFor, pickBesieger } from "@/lib/fleet/rules";

/** Ships join the garrison, or fly back if the land changed hands or has no room left. */
async function joinGarrison(tx: Db, site: Site, fleet: SiteFleet, at: Date): Promise<void> {
  const garrison = garrisonOf(site);
  const hasRoom = (garrison?.tons ?? 0) + fleet.tons <= LAND.BATTLE_LIMIT_TONS;
  if (site.holding.ownerId !== fleet.pilotId || !hasRoom) return flyBack(tx, fleet, at);
  if (garrison) {
    await addToFleet(tx, garrison.id, fleet.ships);
    await tx.fleet.delete({ where: { id: fleet.id } });
    return;
  }
  await tx.fleet.update({ where: { id: fleet.id }, data: { status: "garrison", purpose: "garrison" } });
}

async function arrive(tx: Db, site: Site, fleet: SiteFleet, at: Date): Promise<void> {
  const { holding } = site;
  if (fleet.purpose === "garrison" || holding.ownerId === fleet.pilotId) return joinGarrison(tx, site, fleet, at);
  if (!holding.ownerId) return fightForHolding(tx, site, fleet, at);
  const siege = await tx.fleet.updateMany({
    where: { id: fleet.id, status: "travelling" },
    data: { status: "sieging", battleAt: battleTimeFor(holding, at) },
  });
  if (siege.count !== 1) throw new RaceLostError("fleet arriving");
}

function applyEvent(tx: Db, site: Site, event: SiteEvent): Promise<void> {
  if (event.kind === "arrival") return arrive(tx, site, event.fleet, event.at);
  const ready = besiegersOf(site).filter((fleet) => fleet.battleAt && fleet.battleAt <= event.at);
  return fightForHolding(tx, site, pickBesieger(ready), event.at);
}

/**
 * Settle what is due at one holding, oldest first, each as of its own due time.
 * Returns false when more is left than one transaction may do.
 */
export function settleHolding(key: string): Promise<boolean> {
  return fleetTx(async (tx) => {
    await lockHolding(tx, key);
    const now = new Date();
    const first = await loadSite(tx, key);
    if (!nextEvent(first.fleets, now)) return true;
    await lockYards(tx, pilotsInvolved(first, now));

    for (let done = 0; done < LIMITS.EVENTS_PER_TX; done += 1) {
      const site = await loadSite(tx, key);
      const event = nextEvent(site.fleets, now);
      if (!event) return true;
      await applyEvent(tx, site, event);
    }
    return nextEvent((await loadSite(tx, key)).fleets, now) === null;
  });
}
