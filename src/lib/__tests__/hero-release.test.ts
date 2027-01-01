import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state = { heroes: [] as { id: string; pilotId: string; heroSlug: string; active: boolean }[], log: [] as string[] };
  const tx = {
    $queryRaw: async (sql: TemplateStringsArray) => {
      const isRowLock = /FROM "PilotState" WHERE "id" = .*FOR UPDATE/.test(sql.join("?"));
      state.log.push(isRowLock ? "lock" : "unlocked query");
      return [];
    },
    playerHero: {
      findFirst: async ({ where }: { where: { id: string; pilotId: string } }) =>
        state.heroes.find((x) => x.id === where.id && x.pilotId === where.pilotId) ?? null,
      deleteMany: async ({ where }: { where: { id: string; pilotId: string; active: boolean } }) => {
        state.log.push("delete");
        const before = state.heroes.length;
        state.heroes = state.heroes.filter((x) => !(x.id === where.id && x.pilotId === where.pilotId && x.active === where.active));
        return { count: before - state.heroes.length };
      },
      count: async ({ where }: { where: { pilotId: string } }) => state.heroes.filter((x) => x.pilotId === where.pilotId).length,
    },
  };
  return { state, tx, requireUser: vi.fn() };
});

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/require-user", () => ({ requireUser: h.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: vi.fn(async () => ({ id: "me" })) }));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  economyTx: (fn: (tx: unknown) => Promise<unknown>) => fn(h.tx),
}));

import { POST as releasePost } from "@/app/api/game/heroes/release/route";

const release = (body: unknown) => releasePost(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));
const ids = () => h.state.heroes.map((x) => x.id);

let userSeq = 0;

beforeEach(() => {
  userSeq += 1;
  h.requireUser.mockResolvedValue({ ok: true, userId: `hero-${userSeq}`, role: "user", name: "Nova" });
  h.state.heroes = [
    { id: "reserve", pilotId: "me", heroSlug: "a", active: false },
    { id: "deployed", pilotId: "me", heroSlug: "b", active: true },
    { id: "theirs", pilotId: "someone-else", heroSlug: "c", active: false },
  ];
  h.state.log = [];
});

describe("releasing a mecha", () => {
  it("removes a reserve mecha, under the pilot lock that battles and packs use", async () => {
    const response = await release({ heroId: "reserve" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ releasedId: "reserve", rosterSize: 1 });
    expect(ids()).toEqual(["deployed", "theirs"]);
    expect(h.state.log).toEqual(["lock", "delete"]);
  });

  it("refuses an active mecha until it is deactivated", async () => {
    const response = await release({ heroId: "deployed" });
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("Deactivate");
    expect(ids()).toContain("deployed");
  });

  it("does not reveal or release another pilot's mecha", async () => {
    expect((await release({ heroId: "theirs" })).status).toBe(404);
    expect((await release({ heroId: "missing" })).status).toBe(404);
    expect(ids()).toContain("theirs");
  });

  it("answers a repeated request with 404 and a malformed one with 400", async () => {
    await release({ heroId: "reserve" });
    expect((await release({ heroId: "reserve" })).status).toBe(404);
    for (const body of [null, {}, { heroId: "" }]) expect((await release(body)).status).toBe(400);
  });
});
