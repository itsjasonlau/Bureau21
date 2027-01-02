import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { GAME_CONSTANTS } from "@/lib/constants";
import { pitEntryFee } from "@/lib/fight-pit";

/** What a pilot brings to a fight against a computer pilot. */
export interface FightPurse { credits: number; lifeForce: number; motivation: number; level: number }

const LIFE_FORCE_MINUTES = 2;
const HOUR = 60;

export function waitText(minutes: number): string {
  if (minutes < HOUR) return `${minutes} min`;
  const hours = Math.floor(minutes / HOUR);
  const rest = minutes % HOUR;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Why a pilot cannot start a fight now and what to do about it, or null when it can. Same limits as resolveNpcFight. */
export function entryBlock({ credits, lifeForce, motivation, level }: FightPurse): string | null {
  const { MIN_LIFE_FORCE, MOTIVATION_COST } = FIGHT_PIT_BALANCE;
  if (motivation < MOTIVATION_COST) {
    return `You need ${MOTIVATION_COST} motivation and have ${motivation}. You will have enough in about ${waitText((MOTIVATION_COST - motivation) * GAME_CONSTANTS.MOTIVATION_REGEN_MINUTES)}.`;
  }
  if (lifeForce < MIN_LIFE_FORCE) {
    return `You are too hurt to fight. You will have enough Life Force in about ${waitText((MIN_LIFE_FORCE - lifeForce) * LIFE_FORCE_MINUTES)}.`;
  }
  const fee = pitEntryFee(level);
  return credits < fee ? `The fee is ${fee.toLocaleString("en-US")} credits and you carry ${credits.toLocaleString("en-US")}.` : null;
}
