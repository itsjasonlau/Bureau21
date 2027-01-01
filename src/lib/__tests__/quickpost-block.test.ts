import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  findPilotByCallsign: vi.fn(),
  isCommsBlocked: vi.fn(),
  getBlockedUserIds: vi.fn(),
  create: vi.fn(),
  findMany: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/callsign", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/callsign")>()),
  findPilotByCallsign: mocks.findPilotByCallsign,
}));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  durableRateLimit: vi.fn(async () => ({ limited: false, remaining: 1, retryAfterMs: 0 })),
}));
vi.mock("@/lib/comms-block", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/comms-block")>()),
  isCommsBlocked: mocks.isCommsBlocked,
  getBlockedUserIds: mocks.getBlockedUserIds,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { quickPost: { create: mocks.create, findMany: mocks.findMany, updateMany: mocks.updateMany } },
}));

import { GET, PATCH, POST } from "@/app/api/game/quickpost/route";

const CREATED_AT = new Date("2027-01-01T00:00:00Z");

function request(method: string, body: unknown): Request {
  return new Request("http://localhost/api/game/quickpost", { method, body: JSON.stringify(body) });
}

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  mocks.requireUser.mockResolvedValue({ ok: true, userId: "sender", role: "player", name: "Rook" });
  mocks.findPilotByCallsign.mockResolvedValue({
    status: "found",
    pilot: { id: "p", userId: "recipient", callsign: "Nova" },
  });
  mocks.getBlockedUserIds.mockResolvedValue(new Set());
  mocks.create.mockImplementation(async ({ data }: { data: { id?: string; body: string } }) => ({
    id: data.id ?? "cmd0000000000000000000000",
    body: data.body,
    createdAt: CREATED_AT,
    to: { id: "recipient", name: "Nova" },
  }));
});

async function send(blocked: boolean) {
  mocks.isCommsBlocked.mockResolvedValue(blocked);
  const response = await POST(request("POST", { toCallsign: "Nova", body: "hello" }));
  return { status: response.status, body: await response.json() };
}

describe("sending a QuickPost to someone who blocked you", () => {
  it("looks the same to the sender as any other send", async () => {
    const open = await send(false);
    const blocked = await send(true);

    expect(blocked.status).toBe(open.status);
    expect(blocked.body.notice).toBe(open.body.notice);
    expect(Object.keys(blocked.body.post)).toEqual(Object.keys(open.body.post));
    expect({ ...blocked.body.post, id: "" }).toEqual({ ...open.body.post, id: "" });
    expect(blocked.body.post.id).toMatch(/^[0-9a-f]{24}$/);
    expect(open.body.post.id).toMatch(/^[0-9a-f]{24}$/);
  });

  it("does not claim delivery", async () => {
    const { body } = await send(true);

    expect(body.notice).toMatch(/not confirmed/i);
    expect(body.notice).not.toMatch(/\bsent\b|\bdelivered\b|block/i);
  });

  it("stores the blocked post as withheld, so the recipient can never receive it", async () => {
    await send(true);
    expect(mocks.create.mock.calls[0][0].data.id).toMatch(/^withheld-/);

    mocks.create.mockClear();
    await send(false);
    expect(mocks.create.mock.calls[0][0].data.id).toBeUndefined();
  });
});

describe("the recipient's inbox", () => {
  it("leaves out withheld posts and posts from blocked pilots, including from the unread count", async () => {
    mocks.getBlockedUserIds.mockResolvedValue(new Set(["pest"]));
    mocks.findMany.mockResolvedValueOnce([
      { id: "q1", body: "hi", read: false, createdAt: CREATED_AT, from: { id: "friend", name: "F" } },
    ]);
    mocks.findMany.mockResolvedValueOnce([]);

    const body = await (await GET()).json();

    expect(body.unread).toBe(1);
    expect(mocks.findMany.mock.calls[0][0].where).toEqual({
      toId: "sender",
      NOT: { id: { startsWith: "withheld-" } },
      fromId: { notIn: ["pest"] },
    });
  });

  it("gives the sender no read state or real id for submitted posts", async () => {
    mocks.findMany.mockResolvedValueOnce([]);
    mocks.findMany.mockResolvedValueOnce([
      { id: "withheld-abc", body: "hi", read: false, createdAt: CREATED_AT, to: { id: "r", name: "Nova" } },
    ]);

    const body = await (await GET()).json();

    expect(body.sent).toHaveLength(1);
    expect(body.sent[0]).not.toHaveProperty("read");
    expect(JSON.stringify(body)).not.toContain("withheld");
  });

  it("does not mark hidden posts as read", async () => {
    mocks.getBlockedUserIds.mockResolvedValue(new Set(["pest"]));

    await PATCH(request("PATCH", {}));

    expect(mocks.updateMany.mock.calls[0][0].where).toMatchObject({ read: false, fromId: { notIn: ["pest"] } });
  });
});
