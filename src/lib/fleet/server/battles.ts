import { randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import type { Db } from "@/lib/economy";
import { salvage } from "@/lib/fleet/battle";
import { BATTLE } from "@/lib/fleet/config";
import { PIRATES, holdingSpec } from "@/lib/fleet/server/holdings";
import type { Site, SiteFleet } from "@/lib/fleet/server/site";
import { grantAlloy, recordShips, removeFromFleet } from "@/lib/fleet/server/store";
import { isEmpty, subtractShips, tonsOf } from "@/lib/fleet/rules";
import type { BattleOutcome, ShipCounts } from "@/lib/fleet/types";
import { hktDayNumber } from "@/lib/hkt";

export const newSeed = (): string => randomBytes(32).toString("hex");

/** Applies losses. Returns the fleet as it is now, or null when nothing is left of it. */
export async function applyLosses(
  tx: Db,
  battleId: string,
  fleet: SiteFleet,
  lost: ShipCounts,
): Promise<SiteFleet | null> {
  const left = subtractShips(fleet.ships, lost);
  if (!left) throw new Error(`Battle ${battleId} lost more ships than fleet ${fleet.id} had`);
  await removeFromFleet(tx, fleet.id, lost);
  await recordShips(tx, { pilotId: fleet.pilotId, kind: "loss", refId: battleId, ships: lost, sign: -1 });
  if (!isEmpty(left)) return { ...fleet, ships: left, tons: tonsOf(left) };
  await tx.fleet.delete({ where: { id: fleet.id } });
  return null;
}

/** Plain columns the season standings are counted from. */
export const battleFigures = (outcome: BattleOutcome, at: Date) => ({
  hktDay: hktDayNumber(at),
  attackerTons: tonsOf(outcome.attackerBefore),
  attackerTonsLost: tonsOf(outcome.attackerLost),
  defenderTonsLost: tonsOf(outcome.defenderLost),
});

interface LandBattle {
  id: string;
  site: Site;
  /** Null for pirates. */
  attackerId: string | null;
  outcome: BattleOutcome;
  seed: string;
  at: Date;
  landTaken: boolean;
}

/** Writes the report and pays out salvage. Pirates hold the land when nobody owns it. */
export async function recordBattle(tx: Db, battle: LandBattle): Promise<void> {
  const { id, site, attackerId, outcome, seed, at, landTaken } = battle;
  const defenderId = site.holding.ownerId;
  const pilots = await tx.pilotState.findMany({
    where: { id: { in: [attackerId, defenderId].filter((pilotId) => pilotId !== null) } },
    select: { id: true, callsign: true },
  });
  const nameOf = (pilotId: string | null) =>
    pilotId === null ? PIRATES : (pilots.find((pilot) => pilot.id === pilotId)?.callsign ?? "Unknown pilot");
  const pay = async (pilotId: string | null, amount: number) =>
    pilotId === null ? 0 : grantAlloy(tx, { pilotId, kind: "salvage", battleId: id, amount });
  const wrecks = salvage(outcome);
  await tx.fleetBattle.create({
    data: {
      id, kind: "invasion", place: holdingSpec(site.holding.key).name, holdingKey: site.holding.key,
      attackerId, attackerName: nameOf(attackerId), defenderId, defenderName: nameOf(defenderId),
      winner: outcome.winner, landTaken, happenedAt: at, seed, engineVersion: BATTLE.ENGINE_VERSION,
      outcome: outcome as unknown as Prisma.InputJsonValue, ...battleFigures(outcome, at),
      attackerAlloy: await pay(attackerId, wrecks.attackerAlloy),
      defenderAlloy: await pay(defenderId, wrecks.defenderAlloy),
    },
  });
}
