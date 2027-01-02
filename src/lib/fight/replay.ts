import type { BattleOutcome, FightLife } from "@/lib/battle-engine";

/** One blow as the player sees it. */
export interface ReplayBlow {
  by: "you" | "rival";
  damage: number;
  kind: "hit" | "crit" | "dodge";
  /** Life Force left to the pilot who was struck. */
  lifeLeft: number;
}

/** A finished fight, ready to be shown. */
export interface FightReplay {
  winner: "you" | "rival";
  you: FightLife;
  rival: FightLife;
  blows: ReplayBlow[];
}

type Told = Pick<BattleOutcome, "winner" | "rounds" | "attackerLf" | "defenderLf">;

/** Retells a fight from the side of the pilot who started it. */
export function replayOf({ winner, rounds, attackerLf, defenderLf }: Told): FightReplay {
  return {
    winner: winner === "attacker" ? "you" : "rival",
    you: attackerLf,
    rival: defenderLf,
    blows: rounds.map((r) => ({
      by: r.isByAttacker ? "you" : "rival",
      damage: r.damage,
      kind: r.dodged ? "dodge" : r.crit ? "crit" : "hit",
      lifeLeft: r.defenderLfAfter,
    })),
  };
}

/** More blows than this would blur, so a long fight is shown in fewer, bigger ones. */
const MOST_SHOWN = 16;

/** Joins neighbouring blows by the same pilot until the fight is short enough to watch. */
export function condense(blows: readonly ReplayBlow[]): ReplayBlow[] {
  if (blows.length <= MOST_SHOWN) return [...blows];
  const size = Math.ceil(blows.length / MOST_SHOWN) * 2;
  const parts = Array.from({ length: Math.ceil(blows.length / size) }, (_, i) => blows.slice(i * size, (i + 1) * size));
  return parts.flatMap((part) => {
    // Whoever struck last still strikes last, so the winner lands the final blow.
    const order = part.at(-1)?.by === "rival" ? (["you", "rival"] as const) : (["rival", "you"] as const);
    return order.flatMap((by) => join(part.filter((b) => b.by === by)));
  });
}

function join(blows: readonly ReplayBlow[]): ReplayBlow[] {
  const last = blows.at(-1);
  if (!last) return [];
  const kind = blows.some((b) => b.kind === "crit") ? "crit" : blows.some((b) => b.kind === "hit") ? "hit" : "dodge";
  return [{ by: last.by, kind, lifeLeft: last.lifeLeft, damage: blows.reduce((sum, b) => sum + b.damage, 0) }];
}

/** True when the fight ran out of time with both pilots still standing. */
export function isTimeUp(replay: FightReplay): boolean {
  const end = lifeAfter(replay, replay.blows.length);
  return end.you > 0 && end.rival > 0;
}

const WHOLE_FIGHT_MS = 3700;
const FASTEST_MS = 150;
const SLOWEST_MS = 430;

/** Time between two blows: a short fight has room to breathe, a long one hurries. */
export function beatMs(blows: number): number {
  return Math.round(Math.min(SLOWEST_MS, Math.max(FASTEST_MS, WHOLE_FIGHT_MS / Math.max(1, blows))));
}

/** When a blow lands within its move, and how long a move is, in seconds. Baked into the moves. */
const LANDS_S = 0.16;
const MOVE_S = 0.5;
/** A move may run into the next one by this much. */
const OVERLAP = 0.62;
const SLOWEST_PACE = 0.55;

/** How one move fits into the time until the next blow. */
export function blowTiming(beat: number): { pace: number; landsMs: number } {
  const pace = Math.min(1, Math.max(SLOWEST_PACE, (MOVE_S * 1000 * OVERLAP) / beat));
  // In the quickest fights the blow has to land before the next one starts.
  return { pace, landsMs: Math.min(beat, (LANDS_S * 1000) / pace) };
}

/** Life Force of both pilots after the first `shown` blows. */
export function lifeAfter(replay: FightReplay, shown: number, blows: readonly ReplayBlow[] = replay.blows): { you: number; rival: number } {
  return blows.slice(0, shown).reduce(
    (life, blow) => (blow.by === "you" ? { ...life, rival: blow.lifeLeft } : { ...life, you: blow.lifeLeft }),
    { you: replay.you.start, rival: replay.rival.start },
  );
}
