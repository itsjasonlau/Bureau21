import type { Db } from "@/lib/economy";
import { LAND } from "@/lib/fleet/config";
import { RaceLostError } from "@/lib/fleet/server/db";
import type { SiteFleet } from "@/lib/fleet/server/site";
import { addToFleet } from "@/lib/fleet/server/store";
import { addShips } from "@/lib/fleet/rules";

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

/** The fleets sat out a defence hour. Their arrival order stays, and from now on they may leave. */
export async function passOver(tx: Db, fleets: readonly SiteFleet[], battleAt: Date): Promise<void> {
  if (fleets.length === 0) return;
  await tx.fleet.updateMany({
    where: { id: { in: fleets.map((fleet) => fleet.id) } }, data: { battleAt, passedOver: { increment: 1 } },
  });
}

/** Ships join their pilot's garrison, or fly back when it has no room. Returns the garrison as it is now. */
export async function joinGarrison(
  tx: Db,
  garrison: SiteFleet | null,
  fleet: SiteFleet,
  at: Date,
): Promise<SiteFleet | null> {
  const tons = (garrison?.tons ?? 0) + fleet.tons;
  if (tons > LAND.BATTLE_LIMIT_TONS) {
    await flyBack(tx, fleet, at);
    return garrison;
  }
  if (garrison) {
    await addToFleet(tx, garrison.id, fleet.ships);
    await tx.fleet.delete({ where: { id: fleet.id } });
    return { ...garrison, tons, ships: addShips(garrison.ships, fleet.ships) };
  }
  const stationed = { status: "garrison", purpose: "garrison", battleAt: null };
  const joined = await tx.fleet.updateMany({ where: { id: fleet.id, status: fleet.status }, data: stationed });
  if (joined.count !== 1) throw new RaceLostError("fleet joining a garrison");
  return { ...fleet, ...stationed };
}
