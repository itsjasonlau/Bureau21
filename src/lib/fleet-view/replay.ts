import { SHIP_KEYS, type ShipCounts, type ShipKey } from "@/lib/fleet/types";
import type { ReportSummary, SideSummary } from "@/lib/fleet-view/report";

/*
 * Turns a finished battle into a timed scene. Everything shown comes from the
 * report: a ship only breaks up once the recorded tonnage has fallen far
 * enough, and a type that lost nothing never loses a drawn ship.
 */

export const REPLAY_MS = { intro: 1_100, rounds: 5_500, outro: 1_400 } as const;
export const REPLAY_TOTAL_MS = REPLAY_MS.intro + REPLAY_MS.rounds + REPLAY_MS.outro;

/** Most ships of a type drawn for one side. */
const MAX_DRAWN: ShipCounts = { clerk: 10, bailiff: 6, inspector: 4 };
/** How far from its own edge each type flies, in percent of the way to the enemy's edge. */
const LINE: ShipCounts = { inspector: 17, bailiff: 31, clerk: 40 };
const LINE_SPREAD = 72;
const SHOTS_PER_ROUND = 4;
/** Wrecks start inside this part of their round, so the fire comes first. */
const WRECK_WINDOW = { from: 0.35, to: 0.9 };
const SHOT_LEAD_MS = 220;

export type ReplaySide = "you" | "them";

export interface ReplayShip {
  id: string;
  side: ReplaySide;
  ship: ShipKey;
  /** Percent of the way from your edge to the enemy's. */
  depth: number;
  /** Percent across the field. */
  across: number;
  destroyedAt: number | null;
}

export interface ReplayShot {
  id: string;
  round: number;
  at: number;
  from: ReplayShip;
  to: ReplayShip;
}

export interface ReplayScript {
  ships: ReplayShip[];
  shots: ReplayShot[];
  /** When each round is over and its tonnage counts. */
  roundEndsAt: number[];
  /** False when some ships stand for more than one. */
  drawsEveryShip: boolean;
}

/** Ships drawn for one type. The larger fleet always shows at least as many. */
export function drawnCount(key: ShipKey, count: number, otherCount: number): number {
  if (count === 0) return 0;
  const share = Math.sqrt(count / Math.max(count, otherCount));
  return Math.max(1, Math.min(count, Math.round(MAX_DRAWN[key] * share)));
}

/** Drawn ships that break up. None without losses, all only when every ship was lost. */
export function drawnLosses(drawn: number, before: number, lost: number): number {
  if (lost <= 0) return 0;
  if (lost >= before) return drawn;
  return Math.min(drawn - 1, Math.round((drawn * lost) / before));
}

/** First round by which `share` of the side's losses had happened. */
export function roundReaching(side: SideSummary, share: number): number {
  const index = side.rounds.findIndex((left) => side.tonsBefore - left >= share * side.tonsLost - 1e-9);
  return index === -1 ? side.rounds.length - 1 : index;
}

/** Order in which drawn ships go down: types take turns, and not always from the same end of the line. */
function wreckOrder(ships: ReplayShip[], losses: ShipCounts): string[] {
  const lines = SHIP_KEYS.map((key) => {
    const line = ships.filter((ship) => ship.ship === key);
    const start = Math.floor(line.length / 3);
    return [...line.slice(start), ...line.slice(0, start)].slice(0, losses[key]);
  });
  const longest = Math.max(...lines.map((line) => line.length));
  return Array.from({ length: longest }, (_, i) => lines.flatMap((line) => (line[i] ? [line[i].id] : []))).flat();
}

function formUp(side: ReplaySide, own: SideSummary, other: SideSummary): ReplayShip[] {
  return SHIP_KEYS.flatMap((key) => {
    const count = drawnCount(key, own.before[key], other.before[key]);
    return Array.from({ length: count }, (_, i) => {
      const offset = count === 1 ? 0 : i / (count - 1) - 0.5;
      const stagger = i % 2 === 0 ? 0 : 4;
      const depth = LINE[key] - Math.abs(offset) * 9 - stagger + 2;
      const lean = key === "bailiff" ? 5 : key === "inspector" ? -4 : 0;
      return {
        id: `${side}-${key}-${i}`,
        side,
        ship: key,
        depth: side === "you" ? depth : 100 - depth,
        across: 50 + (side === "you" ? lean : -lean) + offset * LINE_SPREAD * Math.min(1, 0.3 + count * 0.12),
        destroyedAt: null,
      };
    });
  });
}

function withWrecks(ships: ReplayShip[], side: SideSummary, roundMs: number): ReplayShip[] {
  const drawn = (key: ShipKey) => ships.filter((ship) => ship.ship === key).length;
  const losses = Object.fromEntries(
    SHIP_KEYS.map((key) => [key, drawnLosses(drawn(key), side.before[key], side.lost[key])]),
  ) as ShipCounts;
  const order = wreckOrder(ships, losses);
  const rounds = order.map((_, i) => roundReaching(side, (i + 1) / order.length));
  const times = new Map(
    order.map((id, i) => {
      const sameRound = rounds.filter((round) => round === rounds[i]).length;
      const place = i - rounds.indexOf(rounds[i]);
      const spread = (WRECK_WINDOW.to - WRECK_WINDOW.from) * (place / sameRound);
      return [id, REPLAY_MS.intro + roundMs * (rounds[i] + WRECK_WINDOW.from + spread)];
    }),
  );
  return ships.map((ship) => ({ ...ship, destroyedAt: times.get(ship.id) ?? null }));
}

const isFlying = (ship: ReplayShip, at: number) => ship.destroyedAt === null || ship.destroyedAt > at;

/** Pick `i` of a list, heavy ships first but every type gets its turn. */
function pick(list: ReplayShip[], i: number): ReplayShip | undefined {
  return list.length === 0 ? undefined : list[(i * 7 + 3) % list.length];
}

function volleys(ships: ReplayShip[], rounds: number, roundMs: number): ReplayShot[] {
  return Array.from({ length: rounds }, (_, round) => {
    const start = REPLAY_MS.intro + round * roundMs;
    const wrecked = ships.filter((ship) => ship.destroyedAt !== null && ship.destroyedAt >= start && ship.destroyedAt < start + roundMs);
    const killing = wrecked.map((to, i) => ({ to, at: to.destroyedAt! - SHOT_LEAD_MS, index: i + round }));
    const pressing = (["you", "them"] as const).flatMap((side) =>
      Array.from({ length: SHOTS_PER_ROUND }, (_, i) => {
        const at = start + roundMs * ((i + (side === "you" ? 0.1 : 0.45)) / SHOTS_PER_ROUND) * 0.9;
        const targets = ships.filter((ship) => ship.side !== side && isFlying(ship, at + SHOT_LEAD_MS));
        return { to: pick(targets, i + round * 3), at, index: i + round * 5 };
      }),
    );
    return [...killing, ...pressing].flatMap(({ to, at, index }, i) => {
      const from = to && pick(ships.filter((ship) => ship.side !== to.side && isFlying(ship, at + SHOT_LEAD_MS)), index);
      return to && from ? [{ id: `${round}-${i}`, round, at, from, to }] : [];
    });
  }).flat();
}

export function buildReplay({ you, them }: Pick<ReportSummary, "you" | "them">): ReplayScript {
  const rounds = you.rounds.length;
  const roundMs = REPLAY_MS.rounds / rounds;
  const ships = [
    ...withWrecks(formUp("you", you, them), you, roundMs),
    ...withWrecks(formUp("them", them, you), them, roundMs),
  ];
  const fielded = [you, them].reduce((sum, side) => sum + SHIP_KEYS.reduce((n, key) => n + side.before[key], 0), 0);
  return {
    ships,
    shots: volleys(ships, rounds, roundMs),
    roundEndsAt: Array.from({ length: rounds }, (_, i) => REPLAY_MS.intro + (i + 1) * roundMs),
    drawsEveryShip: fielded === ships.length,
  };
}

/** Rounds that are over at this moment of the replay. */
export function roundsOver(script: ReplayScript, atMs: number): number {
  return script.roundEndsAt.filter((end) => end <= atMs).length;
}

/** Tons a side had left after that many rounds, straight from the report. */
export function tonsAfter(side: SideSummary, rounds: number): number {
  return rounds === 0 ? side.tonsBefore : side.rounds[Math.min(rounds, side.rounds.length) - 1];
}


