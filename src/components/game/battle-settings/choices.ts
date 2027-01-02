import { calculateATK, calculateDEF, clampAtkSplit, GAME_CONSTANTS } from "@/lib/constants";

export interface CombatSettings {
  autoHerbs: boolean;
  hideBattleLogs: boolean;
  battleCooldown: number;
  combatStimUse: string;
  atkSplit: number;
}

const SPLIT_STEP = 5;
const MIN_WAIT = GAME_CONSTANTS.PVP_MIN_DEFENDER_COOLDOWN_MINUTES;
const WAITS: readonly number[] = [5, 10, 15, 20, 30];

/** Settings as the game plays them: older saves can sit outside today's limits. */
export function playedSettings(saved: CombatSettings): CombatSettings {
  return { ...saved, battleCooldown: Math.max(MIN_WAIT, saved.battleCooldown), atkSplit: clampAtkSplit(saved.atkSplit) };
}

/** Waits to choose from, with the saved one kept when it is not a usual choice. */
export function waitChoices(saved: number): number[] {
  return [...new Set([...WAITS.filter((minutes) => minutes >= MIN_WAIT), saved])].sort((a, b) => a - b);
}

/** Slider step. An in-between split, such as 47, can only sit on a slider that moves by one. */
export const splitStep = (saved: number): number => (saved % SPLIT_STEP === 0 ? SPLIT_STEP : 1);

/** Strength that goes to each side, before gear. */
export function splitStrength(strength: number, atkSplit: number): { attack: number; defence: number } {
  return { attack: calculateATK(strength, atkSplit, 0), defence: calculateDEF(strength, atkSplit, 0) };
}

export function isSameSettings(a: CombatSettings, b: CombatSettings): boolean {
  return (Object.keys(a) as (keyof CombatSettings)[]).every((key) => a[key] === b[key]);
}
