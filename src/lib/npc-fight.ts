import type { InventoryItem, PilotState } from "@prisma/client";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { panicGainOnLoss, resolvePvpBattle, simulateWinChance, type PvpPilotInput } from "@/lib/battle-engine";
import { EconomyError, guardedPilotUpdate, settleLevelProgression } from "@/lib/economy";
import { replayOf } from "@/lib/fight/replay";
import { pitEntryFee } from "@/lib/fight-pit";
import { INT32_MAX, creditsHeadroom } from "@/lib/int32";
import { prisma } from "@/lib/prisma";
import { secureRandom } from "@/lib/secure-random";
import { planMotivationSpend } from "@/lib/vitals";

export interface NpcFightPayout {
  /** Credits a win pays on top of the returned entry fee. */
  purse: number;
  winXp: number;
  lossXp: number;
}

/**
 * One fight against a server-built opponent, shared by the Fight Pit and the
 * Outer Ring. Costs Fight Pit motivation and the pit entry fee. Throws
 * EconomyError when the pilot cannot fight. `pilot` must come from
 * loadPilotForPlay, so the fight uses regenerated Life Force.
 */
export async function resolveNpcFight(
  pilot: PilotState & { inventory: InventoryItem[] },
  userId: string,
  opponent: PvpPilotInput,
  payout: NpcFightPayout
) {
  const spend = planMotivationSpend(pilot, FIGHT_PIT_BALANCE.MOTIVATION_COST);
  if (spend.available < FIGHT_PIT_BALANCE.MOTIVATION_COST) {
    throw new EconomyError(`Need ${FIGHT_PIT_BALANCE.MOTIVATION_COST} motivation to fight.`);
  }
  if (pilot.lifeForce < FIGHT_PIT_BALANCE.MIN_LIFE_FORCE) {
    throw new EconomyError("Too injured to fight. Recover life force first.");
  }
  const entryFee = pitEntryFee(pilot.level);
  if (pilot.credits < entryFee) throw new EconomyError(`Need ${entryFee} credits entry fee.`);

  const fighter: PvpPilotInput = {
    callsign: pilot.callsign,
    level: pilot.level,
    lifeForce: pilot.lifeForce,
    strength: pilot.strength,
    speed: pilot.speed,
    confidence: pilot.confidence,
    panic: pilot.panic,
    atkSplit: pilot.atkSplit,
    characterSlug: pilot.characterSlug,
    inventory: pilot.inventory,
  };

  const odds = simulateWinChance(fighter, opponent, undefined, undefined, FIGHT_PIT_BALANCE.ODDS_SIMULATIONS, secureRandom, "now");
  const outcome = resolvePvpBattle(fighter, opponent, undefined, undefined, secureRandom);
  const won = outcome.winner === "attacker";

  // The engine's credit purse is PvP-only; the caller's payout applies here.
  const creditsDelta = won ? creditsHeadroom(pilot.credits, payout.purse) : -entryFee;
  const xpReward = won ? payout.winXp : payout.lossXp;
  // The engine never leaves a fighter below 1 LF.
  const lfLost = Math.max(0, pilot.lifeForce - outcome.attackerLfAfter);

  // One guarded write. The motivation snapshot and the Life Force the fight
  // was simulated with must both be unchanged (compare-and-swap), and the entry
  // fee must still be covered: N parallel fights from one snapshot resolve
  // exactly one. LF is written as the damage taken, never as an absolute.
  const updated = await guardedPilotUpdate(
    prisma,
    userId,
    { ...spend.guard, lifeForce: pilot.lifeForce, credits: { gte: entryFee, lte: INT32_MAX - Math.max(0, creditsDelta) } },
    {
      ...spend.data,
      credits: { increment: creditsDelta },
      xp: { increment: xpReward },
      lifeForce: { decrement: lfLost },
      panic: { increment: won ? 0 : panicGainOnLoss(pilot.panic) },
    }
  );
  if (!updated) throw new EconomyError("Another action is still resolving. Try again.", 409);

  const progress = await settleLevelProgression(prisma, userId);

  return {
    won,
    opponent: opponent.callsign,
    opponentLevel: opponent.level,
    /** Estimated win chance with the Life Force the pilot walked in with, in percent. */
    winChance: odds.winPct,
    rounds: outcome.rounds.map((r) =>
      r.dodged
        ? `R${r.round}: ${r.defender} dodges ${r.attacker}.`
        : `R${r.round}: ${r.attacker} hits ${r.defender} for ${r.damage} damage${r.crit ? " [CRIT]" : ""}.`
    ),
    replay: replayOf(outcome),
    // Gross credits returned on a win: the fee back plus the purse.
    creditsReward: won ? entryFee + payout.purse : 0,
    entryFee,
    netCredits: creditsDelta,
    xpReward,
    lfLost,
    lfRemaining: updated.lifeForce,
    credits: updated.credits,
    motivationLeft: updated.motivation,
    level: progress?.level ?? updated.level,
  };
}

export type NpcFightResult = Awaited<ReturnType<typeof resolveNpcFight>>;
