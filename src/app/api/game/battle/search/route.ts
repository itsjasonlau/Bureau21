import {
  ARENA_SEARCH_LIMIT,
  ARENA_SEARCH_MAX,
  ARENA_SEARCH_MIN,
  arenaSearchResult,
  arenaSearchWhere,
} from "@/lib/arena-search";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

/** No control characters: Postgres rejects NUL, and no callsign holds the others. */
const querySchema = z.string().trim().min(ARENA_SEARCH_MIN).max(ARENA_SEARCH_MAX).regex(/^\P{Cc}*$/u);

const PUBLIC_FIELDS = {
  id: true, userId: true, callsign: true, characterSlug: true, level: true,
  inventory: { where: { equipped: true }, select: { name: true, type: true, equipped: true } },
} as const;

export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("battle-search", auth.userId);
  if (limited) return limited;

  const parsed = querySchema.safeParse(new URL(request.url).searchParams.get("q"));
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Type ${ARENA_SEARCH_MIN} to ${ARENA_SEARCH_MAX} characters of a callsign, or a pilot ID.` },
      { status: 400 }
    );
  }

  const where = arenaSearchWhere(auth.userId, parsed.data);
  const [exact, partial] = await Promise.all([
    prisma.pilotState.findMany({ where: where.exact, select: PUBLIC_FIELDS, take: 2 }),
    prisma.pilotState.findMany({
      where: where.partial,
      select: PUBLIC_FIELDS,
      orderBy: [{ callsign: "asc" }, { id: "asc" }],
      take: ARENA_SEARCH_LIMIT + 1,
    }),
  ]);

  return NextResponse.json(arenaSearchResult(exact, partial), { headers: { "Cache-Control": "private, no-store" } });
}
