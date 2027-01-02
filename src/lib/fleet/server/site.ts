import type { Holding } from "@prisma/client";
import type { Db } from "@/lib/economy";
import { toCounts } from "@/lib/fleet/server/store";
import { tonsOf } from "@/lib/fleet/rules";
import type { ShipCounts } from "@/lib/fleet/types";

/** A holding and every fleet on its way there, besieging it or guarding it. */
export interface Site {
  holding: Holding;
  fleets: SiteFleet[];
}

export interface SiteFleet {
  id: string;
  pilotId: string;
  purpose: string;
  status: string;
  departedAt: Date;
  arrivesAt: Date;
  battleAt: Date | null;
  passedOver: number;
  ships: ShipCounts;
  tons: number;
}

export type SiteEvent = { kind: "arrival"; at: Date; fleet: SiteFleet } | { kind: "battle" | "pirates"; at: Date };

export async function loadSite(tx: Db, key: string): Promise<Site> {
  const holding = await tx.holding.findUniqueOrThrow({ where: { key } });
  const rows = await tx.fleet.findMany({
    where: { holdingKey: key, status: { in: ["travelling", "sieging", "garrison"] } },
    include: { stacks: true },
  });
  const fleets = rows.map(({ stacks, ...row }) => {
    const ships = toCounts(stacks);
    return { ...row, ships, tons: tonsOf(ships) };
  });
  return { holding, fleets };
}

export const garrisonOf = (site: Site): SiteFleet | null =>
  site.fleets.find((fleet) => fleet.status === "garrison" && fleet.pilotId === site.holding.ownerId) ?? null;

export const besiegersOf = (site: Site): SiteFleet[] => site.fleets.filter((fleet) => fleet.status === "sieging");

/** Besiegers whose battle is due by `at`. */
export const besiegersDue = (site: Site, at: Date): SiteFleet[] =>
  besiegersOf(site).filter((fleet) => fleet.battleAt && fleet.battleAt <= at);

/** When pirates attack the owner. Nobody attacks land the pirates already hold. */
export const piratesDue = ({ ownerId, piratesAt }: Pick<Holding, "ownerId" | "piratesAt">): Date | null =>
  ownerId ? piratesAt : null;

/** The earliest event due by `now`. At the same moment: arrivals, then the siege, which settles who fights when pirates are due too. */
export function nextEvent({ holding, fleets }: Site, now: Date): SiteEvent | null {
  const arrivals = fleets
    .filter((fleet) => fleet.status === "travelling" && fleet.arrivesAt <= now)
    .sort(
      (a, b) =>
        a.arrivesAt.getTime() - b.arrivesAt.getTime() ||
        a.departedAt.getTime() - b.departedAt.getTime() ||
        (a.id < b.id ? -1 : 1),
    );
  const battles = fleets
    .flatMap((fleet) => (fleet.status === "sieging" && fleet.battleAt && fleet.battleAt <= now ? [fleet.battleAt] : []))
    .sort((a, b) => a.getTime() - b.getTime());

  const [fleet] = arrivals;
  const [battleAt] = battles;
  const piratesAt = piratesDue(holding);
  const fight: SiteEvent | null =
    piratesAt && piratesAt <= now && (!battleAt || piratesAt < battleAt)
      ? { kind: "pirates", at: piratesAt }
      : battleAt ? { kind: "battle", at: battleAt } : null;
  return fleet && (!fight || fleet.arrivesAt <= fight.at) ? { kind: "arrival", at: fleet.arrivesAt, fleet } : fight;
}

/** Everyone whose ships or alloy can change while settling up to `now`. */
export function pilotsInvolved(site: Site, now: Date): string[] {
  const active = site.fleets.filter((fleet) => fleet.status !== "travelling" || fleet.arrivesAt <= now);
  return [...new Set([...active.map((fleet) => fleet.pilotId), ...(site.holding.ownerId ? [site.holding.ownerId] : [])])];
}
