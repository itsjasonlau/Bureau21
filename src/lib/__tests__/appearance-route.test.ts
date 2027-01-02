import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrCreatePilotState: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  findUser: vi.fn(),
  claimCallsign: vi.fn(),
  write: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: async () => ({ ok: true, userId: "u1", name: "Jamie Realname" }) }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.findUser } } }));
vi.mock("@/lib/callsign", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/callsign")>()),
  claimCallsign: mocks.claimCallsign,
}));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  economyTx: (run: (tx: unknown) => unknown) => run({ pilotState: { update: mocks.write }, user: { update: mocks.write } }),
}));

import { POST } from "@/app/api/game/appearance/route";
import { starterCharacters } from "@/lib/starter-characters";

const characterSlug = starterCharacters[0].slug;
const post = (body: object) => POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));
const pilot = (appearanceNeedsSetup: boolean) => ({ callsign: "Jamie Realname", credits: 500, appearanceSelections: 0, appearanceNeedsSetup });

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  mocks.getOrCreatePilotState.mockResolvedValue(pilot(true));
  mocks.guardedPilotUpdate.mockResolvedValue(pilot(false));
  mocks.findUser.mockResolvedValue({ hashedPassword: null });
});

describe("finishing sign-up", () => {
  it("refuses an account with no password that sends no name", async () => {
    const response = await post({ characterSlug });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("Choose a pilot name to continue.");
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("finishes with a name, and stores it as the account name too", async () => {
    expect((await post({ characterSlug, callsign: "Nightjar" })).status).toBe(200);
    expect(mocks.write).toHaveBeenCalledWith({ where: { id: "u1" }, data: { name: "Nightjar" } });
  });

  it("asks nothing of a password account or of a later change of looks", async () => {
    mocks.findUser.mockResolvedValue({ hashedPassword: "hash" });
    expect((await post({ characterSlug })).status).toBe(200);
    mocks.findUser.mockResolvedValue({ hashedPassword: null });
    mocks.getOrCreatePilotState.mockResolvedValue(pilot(false));
    expect((await post({ characterSlug })).status).toBe(200);
  });
});
