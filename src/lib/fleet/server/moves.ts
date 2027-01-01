import type { Db } from "@/lib/economy";
import { RaceLostError } from "@/lib/fleet/server/db";
import type { SiteFleet } from "@/lib/fleet/server/site";

const after = (at: Date, ms: number) => new Date(at.getTime() + Math.max(0, ms));

/** Turn a fleet for home. It lands `travelMs` after `at`. */
export async function turnHome(tx: Db, fleet: Pick<SiteFleet, "id" | "status">, at: Date, travelMs: number): Promise<void> {
  const turned = await tx.fleet.updateMany({
    where: { id: fleet.id, status: fleet.status },
    data: { status: "returning", departedAt: at, battleAt: null, returnsAt: after(at, travelMs) },
  });
  if (turned.count !== 1) throw new RaceLostError("fleet turning home");
}

/** After a fight the way back takes as long as the way out did. */
export function flyBack(tx: Db, fleet: SiteFleet, at: Date): Promise<void> {
  return turnHome(tx, fleet, at, fleet.arrivesAt.getTime() - fleet.departedAt.getTime());
}

/** A fleet still on its way flies back the distance it has covered. */
export function turnAround(tx: Db, fleet: Pick<SiteFleet, "id" | "status" | "departedAt">, now: Date): Promise<void> {
  return turnHome(tx, fleet, now, now.getTime() - fleet.departedAt.getTime());
}
