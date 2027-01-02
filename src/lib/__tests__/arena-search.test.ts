import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/prisma", () => ({ prisma: { pilotState: { findMany: mocks.findMany } } }));

import { GET } from "@/app/api/game/battle/search/route";
import { ARENA_SEARCH_LIMIT, arenaSearchWhere, arenaSearchResult } from "@/lib/arena-search";

function row(n: number, callsign: string) {
  return { id: `cm0abcdefghijklmno${String(n).padStart(6, "0")}`, userId: `u${n}`, callsign, characterSlug: "base-onyx", level: n, inventory: [{ name: "Trainee Vest", type: "armor", equipped: true }] };
}

describe("arenaSearchWhere", () => {
  it("never returns the searcher, a suspended player or an unfinished sign-up", () => {
    for (const where of Object.values(arenaSearchWhere("me", "nova"))) {
      expect(where).toMatchObject({
        userId: { not: "me" },
        appearanceNeedsSetup: false,
        user: { suspended: false },
      });
    }
  });

  it("matches part of a name, ignoring case", () => {
    expect(arenaSearchWhere("me", "ov").partial.OR).toEqual([{ callsign: { contains: "ov", mode: "insensitive" } }]);
  });

  it("treats LIKE wildcards as plain characters", () => {
    const { exact, partial } = arenaSearchWhere("me", "a_b%");
    expect(exact.callsign).toEqual({ equals: "a\\_b\\%", mode: "insensitive" });
    expect(partial.OR).toEqual([{ callsign: { contains: "a\\_b\\%", mode: "insensitive" } }]);
  });

  it("matches the 6 character pilot ID the scanner shows, but not a shorter piece of it", () => {
    expect(arenaSearchWhere("me", "AB12CD").partial.OR).toContainEqual({ id: { endsWith: "ab12cd" } });
    expect(arenaSearchWhere("me", "AB12C").partial.OR).toHaveLength(1);
  });
});

describe("arenaSearchResult", () => {
  it("lists exact names first, once each, and caps the list", () => {
    const partial = Array.from({ length: ARENA_SEARCH_LIMIT + 1 }, (_, i) => row(i + 2, `A Nova ${i}`));
    const result = arenaSearchResult([row(1, "Nova")], [...partial, row(1, "Nova")]);
    expect(result.matches).toHaveLength(ARENA_SEARCH_LIMIT);
    expect(result.matches[0]).toEqual({ userId: "u1", callsign: "Nova", characterSlug: "base-onyx", level: 1, pilotId: "000001", worn: [{ name: "Trainee Vest", type: "armor", equipped: true }] });
    expect(result.hasMore).toBe(true);
  });
});

describe("GET /api/game/battle/search", () => {
  let seq = 0;
  const search = (q: string) => GET(new Request(`http://localhost/api/game/battle/search?q=${encodeURIComponent(q)}`));

  beforeEach(() => {
    seq += 1; // fresh in-memory throttle bucket per test
    mocks.requireUser.mockReset().mockResolvedValue({ ok: true, userId: `s${seq}`, name: "Me" });
    mocks.findMany.mockReset().mockResolvedValue([]);
  });

  it("refuses a visitor who is not signed in", async () => {
    mocks.requireUser.mockResolvedValue({ ok: false, response: Response.json({}, { status: 401 }) });
    expect((await search("nova")).status).toBe(401);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("refuses a search that is too short or too long", async () => {
    expect((await search(" a ")).status).toBe(400);
    expect((await search("a".repeat(41))).status).toBe(400);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("refuses control characters, which the database cannot store", async () => {
    expect((await search("no\u0000va")).status).toBe(400);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("caps every query and reads only public fields", async () => {
    expect((await search("nova")).status).toBe(200);
    for (const [args] of mocks.findMany.mock.calls) {
      expect(args.take).toBeLessThanOrEqual(ARENA_SEARCH_LIMIT + 1);
      expect(args.select).toEqual({ id: true, userId: true, callsign: true, characterSlug: true, level: true, inventory: { where: { equipped: true }, select: { name: true, type: true, equipped: true } } });
    }
  });

  it("slows down a flood of searches", async () => {
    const statuses = [];
    for (let i = 0; i < 80; i++) statuses.push((await search("nova")).status);
    expect(statuses).toContain(429);
  });
});
