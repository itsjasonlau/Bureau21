import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  requireAdmin: vi.fn(),
  durableRateLimit: vi.fn(),
  chatFind: vi.fn(),
  boardFind: vi.fn(),
  quickFind: vi.fn(),
  pilotFind: vi.fn(),
  create: vi.fn(),
  syndicateFind: vi.fn(),
  reportFind: vi.fn(),
  reportUpdateMany: vi.fn(),
  reportFindMany: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser, requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  durableRateLimit: mocks.durableRateLimit,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    chatMessage: { findUnique: mocks.chatFind },
    boardPost: { findUnique: mocks.boardFind },
    quickPost: { findFirst: mocks.quickFind },
    pilotState: { findUnique: mocks.pilotFind },
    syndicate: { findUnique: mocks.syndicateFind },
    user: { findMany: mocks.userFindMany },
    playerReport: {
      create: mocks.create,
      findUnique: mocks.reportFind,
      findMany: mocks.reportFindMany,
      updateMany: mocks.reportUpdateMany,
    },
  },
}));

import { PATCH } from "@/app/api/admin/reports/[reportId]/route";
import { POST } from "@/app/api/game/report/route";
import { loadOpenReports } from "@/lib/player-reports";

const PEST = { id: "pest", name: "Rook" };

function report(body: unknown) {
  return POST(new Request("http://localhost/api/game/report", { method: "POST", body: JSON.stringify(body) }));
}

function review(body: unknown) {
  return PATCH(new Request("http://localhost/api/admin/reports/r1", { method: "PATCH", body: JSON.stringify(body) }), {
    params: Promise.resolve({ reportId: "r1" }),
  });
}

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("failed", { code, clientVersion: "test" });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  for (const fn of Object.values(mocks)) fn.mockReset();
  mocks.requireUser.mockResolvedValue({ ok: true, userId: "viewer", role: "player", name: "Nova" });
  mocks.requireAdmin.mockResolvedValue({ ok: true, userId: "admin", role: "admin", name: "Boss" });
  mocks.durableRateLimit.mockResolvedValue({ limited: false, remaining: 1, retryAfterMs: 0 });
  mocks.create.mockResolvedValue({ id: "r1" });
  mocks.chatFind.mockResolvedValue({ body: "what they said", author: PEST });
});

describe("POST /api/game/report", () => {
  it("stores the server's copy of the text, never the client's", async () => {
    const response = await report({
      contentType: "chat",
      contentId: "m1",
      reason: "harassment",
      note: " again ",
      snapshot: "forged",
      reportedUserId: "innocent",
    });

    expect(response.status).toBe(201);
    expect(mocks.create.mock.calls[0][0].data).toEqual({
      reporterId: "viewer",
      reporterName: "Nova",
      reportedUserId: "pest",
      reportedName: "Rook",
      contentType: "chat",
      contentId: "m1",
      reason: "harassment",
      note: "again",
      snapshot: "what they said",
      dedupeKey: "viewer:chat:m1",
    });
  });

  it("only finds quick posts that were delivered to the reporter", async () => {
    mocks.quickFind.mockResolvedValue(null);

    const response = await report({ contentType: "quickpost", contentId: "q1", reason: "spam" });

    expect(response.status).toBe(404);
    expect(mocks.quickFind.mock.calls[0][0].where).toEqual({
      AND: [{ id: "q1" }, { toId: "viewer", NOT: { id: { startsWith: "withheld-" } } }],
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("snapshots a board post's title and body", async () => {
    mocks.boardFind.mockResolvedValue({ title: "Title", body: "Body", author: PEST });

    await report({ contentType: "board", contentId: "b1", reason: "hate" });

    expect(mocks.create.mock.calls[0][0].data.snapshot).toBe("Title\n\nBody");
  });

  it("snapshots a profile's callsign", async () => {
    mocks.pilotFind.mockResolvedValue({ callsign: "BadName", user: PEST });

    await report({ contentType: "profile", contentId: "pest", reason: "other" });

    expect(mocks.create.mock.calls[0][0].data).toMatchObject({ snapshot: "Callsign: BadName", reportedUserId: "pest" });
  });

  it("reports a syndicate's public text against its leader", async () => {
    mocks.syndicateFind.mockResolvedValue({ name: "Rude Name", tag: "RUD", description: "Rude text", leaderId: "pilot-pest" });
    mocks.pilotFind.mockResolvedValue({ user: PEST });

    expect((await report({ contentType: "syndicate", contentId: "s1", reason: "hate" })).status).toBe(201);

    expect(mocks.pilotFind.mock.calls[0][0].where).toEqual({ id: "pilot-pest" });
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({
      snapshot: "[RUD] Rude Name\n\nRude text",
      reportedUserId: "pest",
    });
  });

  it("answers 404 for a syndicate that has disbanded", async () => {
    mocks.syndicateFind.mockResolvedValue(null);

    expect((await report({ contentType: "syndicate", contentId: "gone", reason: "hate" })).status).toBe(404);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("refuses a second report of the same thing", async () => {
    mocks.create.mockRejectedValue(prismaError("P2002"));

    const response = await report({ contentType: "chat", contentId: "m1", reason: "spam" });

    expect(response.status).toBe(409);
  });

  it("refuses self reports, unknown reasons and long notes", async () => {
    mocks.chatFind.mockResolvedValue({ body: "mine", author: { id: "viewer", name: "Nova" } });

    expect((await report({ contentType: "chat", contentId: "m1", reason: "spam" })).status).toBe(400);
    expect((await report({ contentType: "chat", contentId: "m1", reason: "because" })).status).toBe(400);
    expect(
      (await report({ contentType: "chat", contentId: "m1", reason: "spam", note: "x".repeat(301) })).status
    ).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("limits the rate", async () => {
    mocks.durableRateLimit.mockResolvedValue({ limited: true, remaining: 0, retryAfterMs: 1000 });

    expect((await report({ contentType: "chat", contentId: "m1", reason: "spam" })).status).toBe(429);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("says reporting is unavailable when the table does not exist", async () => {
    mocks.create.mockRejectedValue(prismaError("P2021"));

    const response = await report({ contentType: "chat", contentId: "m1", reason: "spam" });

    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatch(/not been saved/);
  });
});

describe("PATCH /api/admin/reports/[reportId]", () => {
  it("is closed to players", async () => {
    mocks.requireAdmin.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });

    expect((await review({ status: "resolved" })).status).toBe(403);
    expect(mocks.reportUpdateMany).not.toHaveBeenCalled();
  });

  it("closes an open report and records who did it", async () => {
    mocks.reportFind.mockResolvedValue({ contentType: "chat" });
    mocks.reportUpdateMany.mockResolvedValue({ count: 1 });

    expect((await review({ status: "dismissed" })).status).toBe(200);
    const { where, data } = mocks.reportUpdateMany.mock.calls[0][0];
    expect(where).toEqual({ id: "r1", status: "open" });
    expect(data).toEqual({ status: "dismissed", resolvedById: "admin", resolvedAt: expect.any(Date) });
  });

  it("frees a profile to be reported again once its report is closed", async () => {
    mocks.reportFind.mockResolvedValue({ contentType: "profile" });
    mocks.reportUpdateMany.mockResolvedValue({ count: 1 });

    await review({ status: "resolved" });

    expect(mocks.reportUpdateMany.mock.calls[0][0].data.dedupeKey).toBeNull();
  });

  it("reports missing and already closed reports", async () => {
    mocks.reportFind.mockResolvedValueOnce(null);
    expect((await review({ status: "resolved" })).status).toBe(404);

    mocks.reportFind.mockResolvedValueOnce({ contentType: "chat" });
    mocks.reportUpdateMany.mockResolvedValue({ count: 0 });
    expect((await review({ status: "resolved" })).status).toBe(409);
    expect((await review({ status: "open" })).status).toBe(400);
  });
});

describe("loadOpenReports", () => {
  const rows = Array.from({ length: 31 }, (_, i) => ({
    id: `r${i}`,
    reportedUserId: ["gone", "banned", "fine"][i % 3],
    createdAt: new Date(1000 + i),
  }));

  it("pages by position, so closing the last report on a page skips nothing", async () => {
    mocks.reportFindMany.mockResolvedValue(rows);
    mocks.userFindMany.mockResolvedValue([]);

    const { reports, nextCursor } = await loadOpenReports(null);
    expect(reports).toHaveLength(30);
    await loadOpenReports(nextCursor);

    const query = mocks.reportFindMany.mock.calls[1][0];
    expect(query).not.toHaveProperty("cursor");
    expect(query.where).toEqual({
      status: "open",
      OR: [{ createdAt: { gt: new Date(1029) } }, { createdAt: new Date(1029), id: { gt: "r29" } }],
    });
  });

  it("starts from the beginning when the position is malformed", async () => {
    mocks.reportFindMany.mockResolvedValue([]);
    mocks.userFindMany.mockResolvedValue([]);

    await loadOpenReports("nonsense_x");

    expect(mocks.reportFindMany.mock.calls[0][0].where).toEqual({ status: "open" });
  });

  it("shows whether each reported account is active, suspended or deleted", async () => {
    mocks.reportFindMany.mockResolvedValue(rows.slice(0, 3));
    mocks.userFindMany.mockResolvedValue([
      { id: "banned", suspended: true },
      { id: "fine", suspended: false },
    ]);

    const { reports, nextCursor } = await loadOpenReports(null);

    expect(reports.map((report) => report.account)).toEqual(["deleted", "suspended", "active"]);
    expect(nextCursor).toBeNull();
  });
});

describe("docs/sql/add-player-reports.sql", () => {
  const sql = readFileSync(join(process.cwd(), "docs/sql/add-player-reports.sql"), "utf8");
  const model = Prisma.dmmf.datamodel.models.find((m) => m.name === "PlayerReport");
  const SQL_TYPES: Record<string, string> = { String: "TEXT", DateTime: "TIMESTAMP\\(3\\)" };

  it("creates every column Prisma expects, with the same nullability, and no others", () => {
    const fields = model?.fields ?? [];
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) {
      const nullability = field.isRequired ? "[^,\\n]*NOT NULL" : "(?![^,\\n]*NOT NULL)";
      expect(sql, field.name).toMatch(new RegExp(`"${field.name}" ${SQL_TYPES[field.type]}${nullability}`));
    }
    expect(sql.match(/^ {4}"\w+" /gm)).toHaveLength(fields.length);
  });

  it("has no foreign keys, so a report outlives the accounts in it", () => {
    expect(sql).not.toMatch(/REFERENCES/i);
    expect(model?.fields.every((field) => field.kind !== "object")).toBe(true);
  });

  it("can be run twice", () => {
    const creates = sql.match(/^CREATE .*/gm) ?? [];
    expect(creates).toHaveLength(3);
    expect(creates.every((line) => line.includes("IF NOT EXISTS"))).toBe(true);
  });
});
