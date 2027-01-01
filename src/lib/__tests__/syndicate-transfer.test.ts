import { beforeEach, describe, expect, it, vi } from "vitest";

interface Member { pilotId: string; syndicateId: string; role: string }

const h = vi.hoisted(() => {
  const state = {
    syndicates: new Map<string, { id: string; leaderId: string }>(),
    members: [] as { pilotId: string; syndicateId: string; role: string }[],
    log: [] as string[],
    queue: Promise.resolve() as Promise<unknown>,
  };
  const membersOf = (id: string) => state.members.filter((m) => m.syndicateId === id);
  const tx = {
    $queryRaw: async (sql: TemplateStringsArray) => {
      const isRowLock = /FROM "Syndicate" WHERE "id" = .*FOR UPDATE/.test(sql.join("?"));
      state.log.push(isRowLock ? "lock" : "unlocked query");
      return [];
    },
    syndicateMember: {
      findUnique: async ({ where }: { where: { pilotId: string } }) => { state.log.push(`read ${where.pilotId}`); return state.members.find((m) => m.pilotId === where.pilotId) ?? null; },
      count: async ({ where }: { where: { syndicateId: string } }) => membersOf(where.syndicateId).length,
      update: async ({ where, data }: { where: { pilotId: string }; data: { role: string } }) => {
        state.log.push("write");
        state.members = state.members.map((m) => (m.pilotId === where.pilotId ? { ...m, ...data } : m));
      },
      delete: async ({ where }: { where: { pilotId: string } }) => {
        state.log.push("write");
        state.members = state.members.filter((m) => m.pilotId !== where.pilotId);
      },
    },
    syndicate: {
      findUnique: async ({ where }: { where: { id: string } }) => { state.log.push("read leader"); return state.syndicates.get(where.id) ?? null; },
      update: async ({ where, data }: { where: { id: string }; data: { leaderId: string } }) => {
        state.log.push("write");
        state.syndicates.set(where.id, { ...state.syndicates.get(where.id)!, ...data });
      },
      delete: async ({ where }: { where: { id: string } }) => { state.log.push("write"); state.syndicates.delete(where.id); },
    },
  };
  return { state, tx, requireUser: vi.fn() };
});

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/require-user", () => ({ requireUser: h.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: vi.fn(async (userId: string) => ({ id: userId })) }));
vi.mock("@/lib/syndicate-limits", () => ({ syndicateLimitResponse: vi.fn(async () => null), recordSyndicateAction: vi.fn() }));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  // Transactions run one after another, like two that wait on the same row lock.
  economyTx: (fn: (tx: unknown) => Promise<unknown>) => {
    const run = h.state.queue.then(() => fn(h.tx));
    h.state.queue = run.catch(() => undefined);
    return run;
  },
}));

import { POST as leavePost } from "@/app/api/game/syndicate/leave/route";
import { POST as transferPost } from "@/app/api/game/syndicate/transfer/route";

const actAs = (pilotId: string) => h.requireUser.mockResolvedValue({ ok: true, userId: pilotId, role: "user", name: pilotId });
const transfer = (body: unknown) => transferPost(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));
const roles = () => Object.fromEntries(h.state.members.map((m: Member) => [m.pilotId, m.role]));

beforeEach(() => {
  h.state.syndicates = new Map([["s1", { id: "s1", leaderId: "lead" }], ["s2", { id: "s2", leaderId: "rival" }]]);
  h.state.members = [
    { pilotId: "lead", syndicateId: "s1", role: "leader" },
    { pilotId: "mate", syndicateId: "s1", role: "member" },
    { pilotId: "other", syndicateId: "s1", role: "member" },
    { pilotId: "rival", syndicateId: "s2", role: "leader" },
  ];
  h.state.log = [];
});

describe("syndicate leadership transfer", () => {
  it("moves leadership to a member, after which the old leader can leave", async () => {
    actAs("lead");
    expect((await leavePost()).status).toBe(400);
    expect((await transfer({ targetPilotId: "mate" })).status).toBe(200);
    expect(h.state.syndicates.get("s1")?.leaderId).toBe("mate");
    expect(roles()).toMatchObject({ lead: "member", mate: "leader", other: "member" });
    expect((await leavePost()).status).toBe(200);
    expect(roles()).not.toHaveProperty("lead");
  });

  it.each([
    ["a member who is not the leader", "mate", "other", 403],
    ["a pilot with no syndicate", "nobody", "mate", 400],
    ["a target in another syndicate", "lead", "rival", 404],
    ["an unknown target", "lead", "ghost", 404],
    ["the leader themselves", "lead", "lead", 400],
  ])("refuses %s and writes nothing", async (_name, actor, targetPilotId, status) => {
    actAs(actor);
    expect((await transfer({ targetPilotId })).status).toBe(status);
    expect(h.state.log).not.toContain("write");
  });

  it("refuses a malformed body", async () => {
    actAs("lead");
    for (const body of [null, {}, { targetPilotId: "" }, { targetPilotId: 5 }]) expect((await transfer(body)).status).toBe(400);
  });

  it("lets only one of two parallel transfers win", async () => {
    actAs("lead");
    const statuses = (await Promise.all([transfer({ targetPilotId: "mate" }), transfer({ targetPilotId: "other" })])).map((r) => r.status);
    expect(statuses.sort()).toEqual([200, 403]);
    expect(Object.values(roles()).filter((r) => r === "leader")).toHaveLength(2); // one per syndicate
  });

  it("reads the leader and the target only after taking the syndicate lock", async () => {
    actAs("lead");
    await transfer({ targetPilotId: "mate" });
    const lockedAt = h.state.log.indexOf("lock");
    expect(lockedAt).toBeGreaterThan(-1);
    expect(h.state.log.indexOf("read leader")).toBeGreaterThan(lockedAt);
    expect(h.state.log.indexOf("read mate")).toBeGreaterThan(lockedAt);
  });

  it("never leaves a syndicate led by someone who left at the same moment", async () => {
    h.requireUser.mockResolvedValueOnce({ ok: true, userId: "mate" }).mockResolvedValueOnce({ ok: true, userId: "lead" });
    await Promise.all([leavePost(), transfer({ targetPilotId: "mate" })]);
    const leaderId = h.state.syndicates.get("s1")!.leaderId;
    expect(h.state.members.some((m: Member) => m.pilotId === leaderId && m.syndicateId === "s1")).toBe(true);
  });

  it("still disbands when the last member leaves", async () => {
    actAs("rival");
    expect(await (await leavePost()).json()).toEqual({ success: true, disbanded: true });
    expect(h.state.syndicates.has("s2")).toBe(false);
  });
});
