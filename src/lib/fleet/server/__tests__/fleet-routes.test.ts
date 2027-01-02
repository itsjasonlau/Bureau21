import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(), getOrCreatePilotState: vi.fn(), smelt: vi.fn(), build: vi.fn(), raid: vi.fn(), launch: vi.fn(),
  recall: vi.fn(), setDefenceHour: vi.fn(), claimOre: vi.fn(), abandon: vi.fn(), markReportSeen: vi.fn(),
  openFleetState: vi.fn(), readFleetState: vi.fn(), upgradeDock: vi.fn(), readStandings: vi.fn(),
}));
vi.mock("next/cache", () => ({ unstable_cache: (read: () => unknown) => read }));
vi.mock("@/lib/fleet/server/dock", () => ({ upgradeDock: mocks.upgradeDock }));
vi.mock("@/lib/fleet/server/standings", async (original) => ({
  ...(await original<typeof import("@/lib/fleet/server/standings")>()), readStandings: mocks.readStandings,
}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/fleet/server/yard", () => ({ smelt: mocks.smelt, build: mocks.build }));
vi.mock("@/lib/fleet/server/raid", () => ({ raid: mocks.raid }));
vi.mock("@/lib/fleet/server/launch", () => ({ launch: mocks.launch }));
vi.mock("@/lib/fleet/server/land", () => ({
  recall: mocks.recall, setDefenceHour: mocks.setDefenceHour, claimOre: mocks.claimOre, abandon: mocks.abandon,
}));
vi.mock("@/lib/fleet/server/state", () => ({
  markReportSeen: mocks.markReportSeen, openFleetState: mocks.openFleetState, readFleetState: mocks.readFleetState,
}));

import { POST as abandon } from "@/app/api/game/fleet/abandon/route";
import { POST as build } from "@/app/api/game/fleet/build/route";
import { POST as claim } from "@/app/api/game/fleet/claim/route";
import { POST as defenceHour } from "@/app/api/game/fleet/defence-hour/route";
import { POST as dockUpgrade } from "@/app/api/game/fleet/dock-upgrade/route";
import { GET as standings } from "@/app/api/game/fleet/standings/route";
import { POST as launch } from "@/app/api/game/fleet/launch/route";
import { POST as raid } from "@/app/api/game/fleet/raid/route";
import { POST as recall } from "@/app/api/game/fleet/recall/route";
import { POST as reportSeen } from "@/app/api/game/fleet/report-seen/route";
import { POST as smelt } from "@/app/api/game/fleet/smelt/route";
import { GET } from "@/app/api/game/fleet/state/route";
import { EconomyError } from "@/lib/economy";
import { NO_SHIPS } from "@/lib/fleet/config";

const requestKey = "request-key-1";
const fleet = { ...NO_SHIPS, clerk: 10 };
const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError("boom", { code, clientVersion: "test", meta });

const ROUTES = [
  ["smelt", smelt, mocks.smelt, { ore: 5, requestKey }],
  ["build", build, mocks.build, { ship: "clerk", batches: 2, requestKey }],
  ["launch", launch, mocks.launch, { holdingKey: "tithe-mine", ships: fleet, requestKey }],
  ["recall", recall, mocks.recall, { fleetId: "f1" }],
  ["defence-hour", defenceHour, mocks.setDefenceHour, { holdingKey: "tithe-mine", hour: 0 }],
  ["claim", claim, mocks.claimOre, { holdingKey: "tithe-mine" }],
  ["abandon", abandon, mocks.abandon, { holdingKey: "tithe-mine" }],
  ["dock-upgrade", dockUpgrade, mocks.upgradeDock, { level: 0, requestKey }],
  ["report-seen", reportSeen, mocks.markReportSeen, { battleId: "b1" }],
] as const;

let seq = 0;
beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `fleet-user-${++seq}`, role: "player", name: "Nova" });
  mocks.getOrCreatePilotState.mockResolvedValue({ id: "pilot" });
  mocks.openFleetState.mockResolvedValue({ alloy: 1 });
  mocks.readFleetState.mockResolvedValue({ alloy: 2 });
});

describe("fleet routes", () => {
  it.each(ROUTES)("%s runs the command and answers with the state", async (_name, route, command, body) => {
    const response = await route(post(body));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ state: { alloy: 2 } });
    expect(command).toHaveBeenCalledWith({ userId: `fleet-user-${seq}`, pilotId: "pilot" }, body);
  });

  it.each(ROUTES)("%s refuses extra fields, empty bodies and signed-out callers", async (_name, route, command, body) => {
    for (const bad of [{ ...body, seed: "mine" }, {}, null]) expect((await route(post(bad))).status).toBe(400);
    mocks.requireUser.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
    expect((await route(post(body))).status).toBe(401);
    expect(command).not.toHaveBeenCalled();
  });

  it("refuses ship counts that are negative, fractional or missing", async () => {
    for (const ships of [{ ...fleet, clerk: -1 }, { ...fleet, clerk: 1.5 }, { clerk: 1 }, { ...fleet, titan: 1 }]) {
      expect((await launch(post({ holdingKey: "tithe-mine", ships, requestKey }))).status).toBe(400);
      expect((await raid(post({ tier: "picket", ships, requestKey }))).status).toBe(400);
    }
    expect((await raid(post({ tier: "titan", ships: fleet, requestKey }))).status).toBe(400);
  });

  it("returns the battle after a raid", async () => {
    mocks.raid.mockResolvedValue({
      id: "b1", kind: "raid", place: "Pirate picket", attackerId: "pilot", happenedAt: new Date(0), credits: 250, ore: 2,
      outcome: { winner: "attacker", rounds: [] }, attackerAlloy: 3, seed: "hidden",
    });
    const body = await (await raid(post({ tier: "picket", ships: fleet, requestKey }))).json();
    expect(body).toMatchObject({ state: { alloy: 2 }, battle: { id: "b1", you: "attacker", creditsGained: 250, alloyRecovered: 3 } });
    expect(JSON.stringify(body)).not.toContain("hidden");
  });

  it.each([
    ["missing tables", known("P2021"), 503, "not open yet"],
    ["missing tables in raw SQL", known("P2010", { code: "42P01" }), 503, "not open yet"],
    ["a lock timeout", known("P2010", { code: "55P03" }), 503, "busy"],
    ["a deadlock that outlived its retries", known("P2034"), 503, "busy"],
    ["a full connection pool", known("P2024"), 503, "busy"],
    ["a refusal", new EconomyError("No room.", 409), 409, "No room"],
  ])("answers %s in plain words", async (_name, error, status, text) => {
    mocks.openFleetState.mockRejectedValue(error);
    mocks.smelt.mockRejectedValue(error);
    for (const response of [await GET(), await smelt(post({ ore: 1, requestKey }))]) {
      expect(response.status).toBe(status);
      expect((await response.json()).error).toContain(text);
    }
  });

  it.each(["P2025", "P2003", "P2002"])("lets %s that outlived its retries surface as a logged 500", async (code) => {
    mocks.openFleetState.mockRejectedValue(known(code));
    mocks.smelt.mockRejectedValue(known(code));
    // A route that throws is answered with a 500 and logged by src/instrumentation.ts.
    await expect(GET()).rejects.toMatchObject({ code });
    await expect(smelt(post({ ore: 1, requestKey }))).rejects.toMatchObject({ code });
  });

  it("shows the standings with the viewer's own place, and hides pilot ids", async () => {
    const scores = Array.from({ length: 25 }, (_, i) => ({ pilotId: `p${i}`, value: 50 - Math.floor(i / 2) }));
    const top = scores.slice(0, 20).map((score, i) => ({ ...score, userId: `u${i}`, callsign: `C${i}`, characterSlug: "x", place: 1 }));
    const board = { scores: [...scores, { pilotId: "pilot", value: 1.25 }], top };
    const empty = { scores: [], top: [] };
    mocks.readStandings.mockResolvedValue({ updatedAt: "now", boards: { landDays: board, tonsDestroyed: empty, defencesWon: empty } });
    const body = await (await standings()).json();
    expect(body.season.name).toBe("Trial season");
    expect(body.boards.landDays.top).toHaveLength(20);
    expect(body.boards.landDays.you).toEqual({ place: 26, value: 1.2 });
    expect(body.boards.defencesWon).toEqual({ top: [], you: { place: null, value: 0 } });
    expect(JSON.stringify(body)).not.toContain("pilotId");

    const statuses: number[] = [];
    for (let i = 0; i < 31; i += 1) statuses.push((await standings()).status);
    expect(statuses.at(-1)).toBe(429);
    mocks.requireUser.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
    expect((await standings()).status).toBe(401);
  });

  it("says the shipyard is not open when the standings tables are missing", async () => {
    mocks.readStandings.mockRejectedValue(known("P2010", { code: "42P01" }));
    expect((await standings()).status).toBe(503);
  });

  it("limits how fast one pilot can send orders", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 31; i += 1) statuses.push((await smelt(post({ ore: 1, requestKey }))).status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(30);
    expect(statuses[30]).toBe(429);
  });
});
