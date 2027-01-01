import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/require-user", () => ({
  requireUser: vi.fn(async () => ({ ok: true, userId: "me", name: "Me" })),
}));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: vi.fn(async () => ({ id: "p1", level: 10 })) }));
vi.mock("@/lib/prisma", () => ({ prisma: { pilotState: { findMany: mocks.findMany, count: mocks.count } } }));

import { POST } from "@/app/api/game/battle/scanner/route";

beforeEach(() => {
  mocks.findMany.mockReset().mockResolvedValue([]);
  mocks.count.mockReset().mockResolvedValue(0);
});

it("leaves out suspended pilots and pilots who have not finished onboarding", async () => {
  const body = JSON.stringify({ excludeStaff: true });
  expect((await POST(new Request("http://localhost/api", { method: "POST", body }))).status).toBe(200);
  for (const query of [mocks.findMany, mocks.count]) {
    const { AND } = query.mock.calls[0][0].where;
    expect(AND).toContainEqual({ appearanceNeedsSetup: false, user: { suspended: false } });
    expect(AND).toContainEqual({ user: { role: { not: "admin" } } });
  }
});
