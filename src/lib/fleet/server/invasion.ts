import { randomBytes, randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import type { Db } from "@/lib/economy";
import { resolveBattle, salvage } from "@/lib/fleet/battle";
import { BATTLE, LAND, NO_SHIPS } from "@/lib/fleet/config";
import { RaceLostError } from "@/lib/fleet/server/db";
import { PIRATES, holdingSpec } from "@/lib/fleet/server/holdings";
import { flyBack } from "@/lib/fleet/server/moves";
import { besiegersOf, garrisonOf, type Site, type SiteFleet } from "@/lib/fleet/server/site";
import { grantSalvage, recordShips, removeFromFleet } from "@/lib/fleet/server/store";
import { isEmpty, nextDefenceSlot, pirateFleet, subtractShips } from "@/lib/fleet/rules";
import type { BattleOutcome, ShipCounts } from "@/lib/fleet/types";

export const newSeed = (): string => randomBytes(32).toString("hex");

/** Applies losses. Returns the fleet as it is now, or null when nothing is left of it. */
async function applyLosses(tx: Db, battleId: string, fleet: SiteFleet, lost: ShipCounts): Promise<SiteFleet | null> {
  const left = subtractShips(fleet.ships, lost);
  if (!left) throw new Error(`Battle ${battleId} lost more ships than fleet ${fleet.id} had`);
  await removeFromFleet(tx, fleet.id, lost);
  await recordShips(tx, { pilotId: fleet.pilotId, kind: "loss", refId: battleId, ships: lost, sign: -1 });
  if (!isEmpty(left)) return { ...fleet, ships: left };
  await tx.fleet.delete({ where: { id: fleet.id } });
  return null;
}

async function recordBattle(
  tx: Db,
  input: { id: string; site: Site; fleet: SiteFleet; outcome: BattleOutcome; seed: string; at: Date; landTaken: boolean },
): Promise<void> {
  const { id, site, fleet, outcome, seed, at, landTaken } = input;
  const defenderId = site.holding.ownerId;
  const pilots = await tx.pilotState.findMany({
    where: { id: { in: [fleet.pilotId, ...(defenderId ? [defenderId] : [])] } },
    select: { id: true, callsign: true },
  });
  const nameOf = (pilotId: string) => pilots.find((pilot) => pilot.id === pilotId)?.callsign ?? "Unknown pilot";
  const wrecks = salvage(outcome);
  await tx.fleetBattle.create({
    data: {
      id, kind: "invasion", place: holdingSpec(site.holding.key).name, holdingKey: site.holding.key,
      attackerId: fleet.pilotId, attackerName: nameOf(fleet.pilotId),
      defenderId, defenderName: defenderId ? nameOf(defenderId) : PIRATES,
      winner: outcome.winner, landTaken, happenedAt: at, seed, engineVersion: BATTLE.ENGINE_VERSION,
      outcome: outcome as unknown as Prisma.InputJsonValue,
      attackerAlloy: await grantSalvage(tx, fleet.pilotId, id, wrecks.attackerAlloy),
      defenderAlloy: defenderId ? await grantSalvage(tx, defenderId, id, wrecks.defenderAlloy) : 0,
    },
  });
}

async function capture(tx: Db, site: Site, fleet: SiteFleet, at: Date, wasDefended: boolean): Promise<void> {
  const protectionMs = wasDefended ? LAND.PROTECTION_MS : LAND.PROTECTION_UNDEFENDED_MS;
  await tx.holding.update({
    where: { key: site.holding.key },
    data: {
      ownerId: fleet.pilotId, capturedAt: at, protectedUntil: new Date(at.getTime() + protectionMs), oreClaimedAt: at,
      defenceHour: LAND.DEFAULT_DEFENCE_HOUR, pendingDefenceHour: null, pendingDefenceHourAt: null,
    },
  });
  const stationed = await tx.fleet.updateMany({
    where: { id: fleet.id, status: fleet.status },
    data: { status: "garrison", purpose: "garrison", battleAt: null },
  });
  if (stationed.count !== 1) throw new RaceLostError("garrison after capture");
}

/** One fight for the holding as of `at`, against its garrison or the pirates who hold it. */
export async function fightForHolding(tx: Db, site: Site, fleet: SiteFleet, at: Date): Promise<void> {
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
  await recordBattle(tx, { id, site, fleet, outcome, seed, at, landTaken });

  const others = besiegersOf(site).filter((other) => other.id !== fleet.id);
  if (landTaken) {
    if (guards) await flyBack(tx, guards, at);
    for (const other of others) await flyBack(tx, other, at);
    await capture(tx, site, survivors, at, !isEmpty(defender));
    return;
  }
  if (survivors) await flyBack(tx, survivors, at);
  const waiting = others.filter((other) => other.battleAt && other.battleAt <= at).map((other) => other.id);
  if (waiting.length === 0) return;
  await tx.fleet.updateMany({ where: { id: { in: waiting } }, data: { battleAt: nextDefenceSlot(site.holding, at) } });
}
