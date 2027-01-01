import type { Prisma } from "@prisma/client";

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
  level: number;
}

export interface ArenaMatch {
  userId: string;
  callsign: string;
  level: number;
  pilotId: string;
}

export interface ArenaSearchResult {
  /** Set when exactly one pilot has the typed name, so the fight can start at once. */
  exactUserId: string | null;
  matches: ArenaMatch[];
  hasMore: boolean;
}

/** Prisma passes these through to ILIKE, where "_" and "%" are wildcards. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

export function arenaSearchWhere(searcherUserId: string, query: string) {
  const visible = { userId: { not: searcherUserId }, user: { suspended: false } };
  const name = escapeLike(query);
  const byId = PILOT_ID_PATTERN.test(query) ? [{ id: { endsWith: query.toLowerCase() } }] : [];
  return {
    exact: { ...visible, callsign: { equals: name, mode: "insensitive" } },
    partial: { ...visible, OR: [{ callsign: { contains: name, mode: "insensitive" } }, ...byId] },
  } satisfies Record<string, Prisma.PilotStateWhereInput>;
}

export function arenaSearchResult(exact: ArenaSearchRow[], partial: ArenaSearchRow[]): ArenaSearchResult {
  const unique = [...new Map([...exact, ...partial].map((row) => [row.userId, row])).values()];
  return {
    exactUserId: exact.length === 1 ? exact[0].userId : null,
    matches: unique.slice(0, ARENA_SEARCH_LIMIT).map(({ id, userId, callsign, level }) => ({
      userId,
      callsign,
      level,
      pilotId: id.slice(-PILOT_ID_LENGTH).toUpperCase(),
    })),
    hasMore: unique.length > ARENA_SEARCH_LIMIT,
  };
}
