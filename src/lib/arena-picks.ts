import type { Prisma } from "@prisma/client";
import { ARENA_PUBLIC_FIELDS, toArenaMatch, type ArenaMatch, type ArenaSearchRow } from "@/lib/arena-search";
import { isPilotNewbieProtected } from "@/lib/constants";
import { FINDABLE_PILOT } from "@/lib/pilot-visibility";

/** Pilots the Battle page offers before the player searches. */

export const ARENA_PICKS = 4;
const LEVELS_AROUND = 5;
/** From this level on, a pilot may not attack anyone at level 5 or below. */
const GROWN_LEVEL = 6;
/** Some rows drop out below, so more are read than shown. */
export const ARENA_PICK_ROWS = 24;

export type ArenaPickRow = ArenaSearchRow & { createdAt: Date };

export const ARENA_PICK_FIELDS = { ...ARENA_PUBLIC_FIELDS, createdAt: true } satisfies Prisma.PilotStateSelect;

export function arenaPicksWhere(me: { userId: string; level: number }) {
  const lowest = Math.max(me.level >= GROWN_LEVEL ? GROWN_LEVEL : 1, me.level - LEVELS_AROUND);
  return {
    userId: { not: me.userId },
    ...FINDABLE_PILOT,
    level: { gte: lowest, lte: me.level + LEVELS_AROUND },
  } satisfies Prisma.PilotStateWhereInput;
}

/** The closest levels first. Pilots nobody may attack yet are left out; the game still checks every fight. */
export function arenaPicks(rows: readonly ArenaPickRow[], level: number, now: Date): ArenaMatch[] {
  return rows
    .filter((row) => !isPilotNewbieProtected(row, now))
    .toSorted((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level) || a.callsign.localeCompare(b.callsign))
    .slice(0, ARENA_PICKS)
    .map(toArenaMatch);
}
