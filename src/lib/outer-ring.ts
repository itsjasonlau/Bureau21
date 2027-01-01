import { FIGHT_PIT_BALANCE, OUTER_RING_BALANCE } from "@/lib/balance";
import type { PvpPilotInput } from "@/lib/battle-engine";
import { pitPurse, referencePilot } from "@/lib/fight-pit";

/** Pilot level at which the district's first target opens. */
export const OUTER_RING_UNLOCK_LEVEL = 15;

export interface OuterRingTarget {
  slug: string;
  name: string;
  description: string;
  difficulty: "HARD" | "EXTREME" | "LEGENDARY";
  levelReq: number;
  /** Levels above the pilot. Stays inside the Fight Pit's opponent band. */
  levelOffset: number;
}

export const OUTER_RING_TARGETS: readonly OuterRingTarget[] = [
  {
    slug: "voidborn-sentinel",
    name: "Voidborn Sentinel",
    description: "An ancient automated guardian from a derelict deep-space platform.",
    difficulty: "HARD",
    levelReq: OUTER_RING_UNLOCK_LEVEL,
    levelOffset: 0,
  },
  {
    slug: "apex-marauder",
    name: "Apex Marauder",
    description: "An elite outer-ring raider with hardened exo-armor and plasma cannons.",
    difficulty: "EXTREME",
    levelReq: 18,
    levelOffset: 1,
  },
  {
    slug: "void-titan",
    name: "Void Titan",
    description: "A legendary war machine rumored to have survived three sector wars.",
    difficulty: "LEGENDARY",
    levelReq: 22,
    levelOffset: 2,
  },
];

export function findOuterRingTarget(slug: string): OuterRingTarget | undefined {
  return OUTER_RING_TARGETS.find((target) => target.slug === slug);
}

/** The target scaled to the pilot: a typical pilot of (pilot level + offset). */
export function outerRingOpponent(target: OuterRingTarget, pilotLevel: number): PvpPilotInput {
  return referencePilot(pilotLevel + target.levelOffset, target.name);
}

/** Fight Pit rewards for that opponent level, reduced because the pilot picks the opponent. */
export function outerRingPayout(opponentLevel: number) {
  const share = (amount: number) => Math.floor(amount * OUTER_RING_BALANCE.REWARD_SHARE_OF_PIT);
  return {
    purse: share(pitPurse(opponentLevel)),
    winXp: share(opponentLevel * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL),
    lossXp: share(opponentLevel * FIGHT_PIT_BALANCE.LOSS_XP_PER_LEVEL),
  };
}
