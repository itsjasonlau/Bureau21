import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), getBlockedUserIds: vi.fn(), findMany: vi.fn(), create: vi.fn() }));
vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/comms-block", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/comms-block")>()),
  getBlockedUserIds: mocks.getBlockedUserIds,
}));
vi.mock("@/lib/rate-limit", () => ({ durableRateLimit: async () => ({ limited: false }), claimOnce: vi.fn(), releaseClaim: vi.fn(), tooManyRequests: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { boardPost: { findMany: mocks.findMany, create: mocks.create } } }));

import { GET, POST } from "@/app/api/game/boards/route";

beforeEach(() => {
  mocks.requireUser.mockResolvedValue({ ok: true, userId: "viewer", role: "player", name: "Nova" });
  mocks.findMany.mockReset().mockResolvedValue([]);
});

describe("POST /api/game/boards", () => {
  const write = (category: string) =>
    POST(new Request("http://localhost/api/game/boards", { method: "POST", body: JSON.stringify({ title: "Hello", body: "News", category }) }));

  it("lets only admins write announcements", async () => {
    mocks.create.mockReset().mockResolvedValue({ id: "post" });

    expect((await write("announcements")).status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
    expect((await write("trading")).status).toBe(200);

    mocks.requireUser.mockResolvedValue({ ok: true, userId: "boss", role: "admin", name: "Boss" });
    expect((await write("announcements")).status).toBe(200);
  });
});

describe("GET /api/game/boards", () => {
  it("leaves out posts by pilots the viewer blocked", async () => {
    mocks.getBlockedUserIds.mockResolvedValue(new Set(["pest"]));

    await GET(new Request("http://localhost/api/game/boards?category=trading"));

    expect(mocks.findMany.mock.calls[0][0].where).toEqual({ category: "trading", authorId: { notIn: ["pest"] } });
  });

  it("adds no author filter when nobody is blocked", async () => {
    mocks.getBlockedUserIds.mockResolvedValue(new Set());

    await GET(new Request("http://localhost/api/game/boards"));

    expect(mocks.findMany.mock.calls[0][0].where).toEqual({});
  });
});
