import { expect, it, vi } from "vitest";

vi.mock("@/lib/require-user", () => ({ requireUser: async () => ({ ok: true, userId: "busy", name: "Nova" }) }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/pilot-sync", () => ({ loadPilotForPlay: async () => ({ id: "p" }) }));
vi.mock("@/lib/game-state", () => ({ getOrCreateMissions: async () => [], getOrCreatePilotState: async () => ({ id: "p" }) }));
vi.mock("@/lib/daily-contracts-store", () => ({ getDailyContracts: async () => [] }));

import { GET as contracts } from "@/app/api/game/contracts/route";
import { POST as equip } from "@/app/api/game/inventory/equip/route";
import { GET as state } from "@/app/api/game/state/route";

const badEquip = () => equip(new Request("http://localhost/api", { method: "POST", body: "{}" }));

it.each([
  ["state", state, 120, 200],
  ["contracts", contracts, 60, 200],
  ["equip", badEquip, 120, 400],
] as const)("%s allows normal play and stops a flood", async (_name, call, perMinute, normal) => {
  for (let i = 0; i < perMinute; i++) expect((await call()).status).toBe(normal);
  expect((await call()).status).toBe(429);
});
