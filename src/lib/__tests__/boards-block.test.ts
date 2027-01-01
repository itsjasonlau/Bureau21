import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), getBlockedUserIds: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/comms-block", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/comms-block")>()),
  getBlockedUserIds: mocks.getBlockedUserIds,
}));
vi.mock("@/lib/prisma", () => ({ prisma: { boardPost: { findMany: mocks.findMany } } }));

import { GET } from "@/app/api/game/boards/route";

beforeEach(() => {
  mocks.requireUser.mockResolvedValue({ ok: true, userId: "viewer", role: "player", name: "Nova" });
  mocks.findMany.mockReset().mockResolvedValue([]);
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
