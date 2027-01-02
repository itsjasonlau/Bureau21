import { randomUUID } from "crypto";
import type { FleetBattle, Prisma } from "@prisma/client";
import { EconomyError } from "@/lib/economy";
import { resolveBattle, salvage } from "@/lib/fleet/battle";
import { BATTLE, LAND, RAIDS, RAIDS_PER_DAY } from "@/lib/fleet/config";
import { yardCommand, type CommandContext, type Commander } from "@/lib/fleet/server/command";
import { RaceLostError } from "@/lib/fleet/server/db";
import { PIRATES } from "@/lib/fleet/server/holdings";
import { battleFigures, newSeed } from "@/lib/fleet/server/battles";
import {
  findRequest, grantAlloy, grantRewards, recordShips, rememberRequest, takeFromHangar, toCounts,
} from "@/lib/fleet/server/store";
import { isEmpty, pirateFleet, subtractShips, tonsOf } from "@/lib/fleet/rules";
import type { RaidTier, ShipCounts } from "@/lib/fleet/types";
import { isSameHktDay } from "@/lib/hkt";

export function raidsUsedToday(yard: { raidsToday: number; lastRaidAt: Date | null } | null, now: Date): number {
  return yard?.lastRaidAt && isSameHktDay(yard.lastRaidAt, now) ? yard.raidsToday : 0;
}

async function countRaid({ tx, pilotId, now }: CommandContext): Promise<void> {
  const yard = await tx.shipyard.findUniqueOrThrow({ where: { pilotId } });
  const used = raidsUsedToday(yard, now);
  if (used >= RAIDS_PER_DAY) {
    throw new EconomyError(`You have flown all ${RAIDS_PER_DAY} raids today. New raids open at midnight Hong Kong time.`);
  }
  const counted = await tx.shipyard.updateMany({
    where: { pilotId, raidsToday: yard.raidsToday, lastRaidAt: yard.lastRaidAt },
    data: { raidsToday: used + 1, lastRaidAt: now },
  });
  if (counted.count !== 1) throw new RaceLostError("daily raid count");
}

async function fight(context: CommandContext, tier: RaidTier, ships: ShipCounts): Promise<FleetBattle> {
  const { tx, pilotId, now } = context;
  const raid = RAIDS[tier];
  const id = randomUUID();
  const seed = newSeed();
  const outcome = resolveBattle({ attacker: ships, defender: pirateFleet(raid.tons, seed), seed });
  const won = outcome.winner === "attacker";

  await takeFromHangar(tx, pilotId, outcome.attackerLost);
  await recordShips(tx, { pilotId, kind: "loss", refId: id, ships: outcome.attackerLost, sign: -1 });
  const attackerAlloy = await grantAlloy(tx, {
    pilotId, kind: "salvage", battleId: id, amount: salvage(outcome).attackerAlloy,
  });
  const { callsign } = await tx.pilotState.findUniqueOrThrow({ where: { id: pilotId }, select: { callsign: true } });
  // Only wins count toward taking land.
  if (won) await tx.shipyard.update({ where: { pilotId }, data: { raidsFinished: { increment: 1 } } });
  const paid = won ? await grantRewards(tx, pilotId, raid) : { credits: 0, ore: 0 };
  const alloy = won ? await grantAlloy(tx, { pilotId, kind: "prize", battleId: id, amount: raid.alloy }) : 0;
  return tx.fleetBattle.create({
    data: {
      id, kind: "raid", place: raid.name, attackerId: pilotId, attackerName: callsign, defenderName: PIRATES,
      winner: outcome.winner, happenedAt: now, seed, engineVersion: BATTLE.ENGINE_VERSION,
      outcome: outcome as unknown as Prisma.InputJsonValue, attackerAlloy, credits: paid.credits, ore: paid.ore, alloy,
      ...battleFigures(outcome, now),
    },
  });
}

/** Settles at once. Returns the same battle when the request is sent again. */
export function raid(
  who: Commander,
  input: { tier: RaidTier; ships: ShipCounts; requestKey: string },
): Promise<FleetBattle> {
  return yardCommand(who, async (context) => {
    const { tx, pilotId } = context;
    const earlier = await findRequest(tx, pilotId, "raid", input.requestKey);
    if (earlier) return tx.fleetBattle.findUniqueOrThrow({ where: { id: earlier } });
    if (isEmpty(input.ships)) throw new EconomyError("Choose some ships to send.");
    if (tonsOf(input.ships) > LAND.BATTLE_LIMIT_TONS) {
      throw new EconomyError(`A raid can have at most ${LAND.BATTLE_LIMIT_TONS.toLocaleString("en-US")} tons of ships.`);
    }
    const hangar = toCounts(await tx.hangarStack.findMany({ where: { pilotId } }));
    if (!subtractShips(hangar, input.ships)) throw new EconomyError("You do not have those ships docked.");

    await countRaid(context);
    const battle = await fight(context, input.tier, input.ships);
    await rememberRequest(tx, { pilotId, kind: "raid", requestKey: input.requestKey, refId: battle.id });
    return battle;
  });
}
