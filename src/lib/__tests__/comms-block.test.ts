import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  upsert: vi.fn(),
  updateMany: vi.fn(),
  count: vi.fn(),
  userFindUnique: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  requireUser: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    watchlist: {
      findMany: mocks.findMany,
      findFirst: mocks.findFirst,
      upsert: mocks.upsert,
      updateMany: mocks.updateMany,
      count: mocks.count,
    },
    user: { findUnique: mocks.userFindUnique },
  },
}));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));

import { POST } from "@/app/api/game/block/route";
import { getBlockedUserIds, isCommsBlocked } from "@/lib/comms-block";

function post(body: unknown): Request {
  return new Request("http://localhost/api/game/block", { method: "POST", body: JSON.stringify(body) });
}

let seq = 0;
let viewer = "";

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  viewer = `viewer-${++seq}`;
  mocks.requireUser.mockResolvedValue({ ok: true, userId: viewer, role: "player", name: "Nova" });
  mocks.userFindUnique.mockResolvedValue({ id: "target", name: "Rook" });
  mocks.getOrCreatePilotState.mockImplementation(async (userId: string) => ({ id: `pilot-of-${userId}` }));
  mocks.updateMany.mockResolvedValue({ count: 1 });
});

describe("block lookups", () => {
  it("returns the user ids the viewer has blocked, and only asks for blocking rows", async () => {
    mocks.findMany.mockResolvedValue([{ targetPilot: { userId: "a" } }, { targetPilot: { userId: "b" } }]);

    expect(await getBlockedUserIds(viewer)).toEqual(new Set(["a", "b"]));
    expect(mocks.findMany.mock.calls[0][0].where).toEqual({ pilot: { userId: viewer }, blockComms: true });
  });

  it("checks one direction only: the recipient blocking the sender", async () => {
    mocks.findFirst.mockResolvedValue({ id: "w1" });

    expect(await isCommsBlocked("recipient", "sender")).toBe(true);
    expect(mocks.findFirst.mock.calls[0][0].where).toEqual({
      pilot: { userId: "recipient" },
      targetPilot: { userId: "sender" },
      blockComms: true,
    });
  });
});

describe("POST /api/game/block", () => {
  it("blocks a pilot who is not on the watchlist by adding the row", async () => {
    const response = await POST(post({ userId: "target", blocked: true }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ blocked: true });
    expect(mocks.upsert.mock.calls[0][0]).toMatchObject({
      create: { pilotId: `pilot-of-${viewer}`, targetPilotId: "pilot-of-target", blockComms: true },
      update: { blockComms: true },
    });
  });

  it("is never stopped by the watchlist size limit", async () => {
    mocks.count.mockResolvedValue(50);

    expect((await POST(post({ userId: "target", blocked: true }))).status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });

  it("still blocks when a parallel request inserted the row first", async () => {
    mocks.upsert.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "test" })
    );

    expect((await POST(post({ userId: "target", blocked: true }))).status).toBe(200);
    expect(mocks.updateMany.mock.calls[0][0].data).toEqual({ blockComms: true });
  });

  it("unblocks without creating a row", async () => {
    const response = await POST(post({ userId: "target", blocked: false }));

    expect(await response.json()).toEqual({ blocked: false });
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.updateMany.mock.calls[0][0]).toEqual({
      where: { pilot: { userId: viewer }, targetPilot: { userId: "target" } },
      data: { blockComms: false },
    });
  });

  it("refuses self blocks, unknown pilots and bad payloads", async () => {
    expect((await POST(post({ userId: viewer, blocked: true }))).status).toBe(400);
    expect((await POST(post({ userId: "target" }))).status).toBe(400);
    mocks.userFindUnique.mockResolvedValue(null);
    expect((await POST(post({ userId: "ghost", blocked: true }))).status).toBe(404);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
