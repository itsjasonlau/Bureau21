import type { Prisma } from "@prisma/client";
import { wornBy } from "@/lib/wardrobe/outfit";
import type { WornItem } from "@/lib/wardrobe/types";
import { FINDABLE_PILOT } from "@/lib/pilot-visibility";

/** Arena target search: by part of a callsign, or by the pilot ID the scanner shows. */

export const ARENA_SEARCH_MIN = 2;
export const ARENA_SEARCH_MAX = 40;
export const ARENA_SEARCH_LIMIT = 10;

/** The scanner shows the last 6 characters of the pilot row id. */
const PILOT_ID_LENGTH = 6;
const PILOT_ID_PATTERN = /^[a-z0-9]{6,}$/i;

export interface ArenaSearchRow {
  id: string;
  userId: string;
  callsign: string;
  characterSlug: string;
  level: number;
  inventory: WornItem[];
}

export interface ArenaMatch {
  userId: string;
  callsign: string;
  characterSlug: string;
  level: number;
  pilotId: string;
  /** Equipped gear, as anyone can see on the pilot's profile. */
  worn: WornItem[];
}

export interface ArenaSearchResult {
  matches: ArenaMatch[];
  hasMore: boolean;
}

/** Prisma passes these through to ILIKE, where "_" and "%" are wildcards. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

export function arenaSearchWhere(searcherUserId: string, query: string) {
  const visible = { userId: { not: searcherUserId }, ...FINDABLE_PILOT };
  const name = escapeLike(query);
  const byId = PILOT_ID_PATTERN.test(query) ? [{ id: { endsWith: query.toLowerCase() } }] : [];
  return {
    exact: { ...visible, callsign: { equals: name, mode: "insensitive" } },
    partial: { ...visible, OR: [{ callsign: { contains: name, mode: "insensitive" } }, ...byId] },
  } satisfies Record<string, Prisma.PilotStateWhereInput>;
}

/** All that other players may see of a pilot here. */
export const ARENA_PUBLIC_FIELDS = {
  id: true, userId: true, callsign: true, characterSlug: true, level: true,
  inventory: { where: { equipped: true }, select: { name: true, type: true, equipped: true } },
} satisfies Prisma.PilotStateSelect;

export function toArenaMatch({ id, userId, callsign, characterSlug, level, inventory }: ArenaSearchRow): ArenaMatch {
  return { userId, callsign, characterSlug, level, pilotId: id.slice(-PILOT_ID_LENGTH).toUpperCase(), worn: wornBy(inventory) };
}

export function arenaSearchResult(exact: ArenaSearchRow[], partial: ArenaSearchRow[]): ArenaSearchResult {
  const unique = [...new Map([...exact, ...partial].map((row) => [row.userId, row])).values()];
  return {
    matches: unique.slice(0, ARENA_SEARCH_LIMIT).map(toArenaMatch),
    hasMore: unique.length > ARENA_SEARCH_LIMIT,
  };
}
