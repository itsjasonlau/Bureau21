import { SIMULATOR_BALANCE } from "@/lib/balance";
import { resolvePvpBattle, type BattleOutcome, type PvpPilotInput } from "@/lib/battle-engine";
import { isSameHktDay } from "@/lib/hkt";
import type { Rng } from "@/lib/secure-random";
import { displayMaxLifeForce } from "@/lib/vitals";

type Pilot = Omit<PvpPilotInput, "credits" | "maxLoss">;

/** A weaker copy of the pilot, in the same gear. */
export function hologramOf(pilot: Pilot): PvpPilotInput {
  const share = SIMULATOR_BALANCE.HOLOGRAM_STRENGTH;
  return {
    ...fitFor(pilot),
    callsign: "Your hologram",
    strength: pilot.strength * share,
    speed: pilot.speed * share,
    confidence: pilot.confidence * share,
    panic: 0,
  };
}

/** Practice always starts at full health, so an injured pilot can still train. */
function fitFor(pilot: Pilot): PvpPilotInput {
  return {
    callsign: pilot.callsign,
    level: pilot.level,
    lifeForce: displayMaxLifeForce(pilot),
    strength: pilot.strength,
    speed: pilot.speed,
    confidence: pilot.confidence,
    panic: pilot.panic,
    atkSplit: pilot.atkSplit,
    characterSlug: pilot.characterSlug,
    inventory: pilot.inventory,
  };
}

export function fightHologram(pilot: Pilot, rng: Rng): BattleOutcome {
  return resolvePvpBattle(fitFor(pilot), hologramOf(pilot), undefined, undefined, rng);
}

/** What one session pays, in credits or in XP. */
export function simulatorPay(level: number, isWon: boolean): { credits: number; xp: number } {
  const share = isWon ? 1 : SIMULATOR_BALANCE.LOSS_SHARE;
  return {
    credits: Math.floor(level * SIMULATOR_BALANCE.CREDIT_MULTIPLIER * share),
    xp: Math.floor(level * SIMULATOR_BALANCE.XP_MULTIPLIER * share),
  };
}

/** Sessions used on this game day. */
export function simulatorTrainsToday(pilot: { simTrainsToday: number; lastSimTrainAt: Date | null }, now: Date): number {
  return pilot.lastSimTrainAt && isSameHktDay(pilot.lastSimTrainAt, now) ? pilot.simTrainsToday : 0;
}
