import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  recordContractProgress: vi.fn(),
  itemCreate: vi.fn(),
  secureRandom: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/daily-contracts-store", () => ({ recordContractProgress: mocks.recordContractProgress }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/secure-random", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/secure-random")>()),
  secureRandom: mocks.secureRandom,
}));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  economyTx: (run: (tx: unknown) => unknown) => run({ inventoryItem: { create: mocks.itemCreate } }),
}));

import { POST } from "@/app/api/game/smuggling-run/route";
import { SMUGGLER_RUNS, smugglerFine } from "@/lib/balance";

const post = (body: unknown) => POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));

let userSeq = 0;
const pilot = (overrides = {}) => ({
  id: "pilot-1", credits: 5_000, ore: 100, motivation: 200, lastMotivationAt: new Date(), createdAt: new Date(0), ...overrides,
});

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `smuggler-${userSeq}`, name: "Nova" });
  mocks.getOrCreatePilotState.mockResolvedValue(pilot());
  mocks.guardedPilotUpdate.mockResolvedValue({ id: "pilot-1", credits: 1, motivation: 2, ore: 3 });
});

const [quiet, , big] = SMUGGLER_RUNS;

describe("smuggling runs", () => {
  it("pays exactly the stated amount when delivered", async () => {
    for (const run of SMUGGLER_RUNS) {
      mocks.guardedPilotUpdate.mockClear();
      mocks.secureRandom.mockReturnValue(run.risk);
      const response = await post({ run: run.key, fine: smugglerFine(run, 5_000) });

      expect(await response.json()).toMatchObject({ success: true, creditsGained: run.pay });
      expect(mocks.guardedPilotUpdate.mock.calls[0][3]).toMatchObject({
        credits: { increment: run.pay },
        motivation: 200 - run.motivation,
      });
    }
    expect(mocks.recordContractProgress).toHaveBeenCalledTimes(SMUGGLER_RUNS.length);
  });

  it("charges exactly the stated fine when caught, only inside the stated risk", async () => {
    mocks.secureRandom.mockReturnValue(big.risk - 0.0001);
    const response = await post({ run: big.key, fine: 150 });

    expect(await response.json()).toMatchObject({ success: false, creditsGained: -150 });
    expect(mocks.guardedPilotUpdate.mock.calls[0][2]).toMatchObject({ credits: { gte: 150 } });
    expect(mocks.recordContractProgress).not.toHaveBeenCalled();
  });

  it("never catches the quiet drop", async () => {
    mocks.secureRandom.mockReturnValue(0);
    expect(await (await post({ run: quiet.key, fine: 0 })).json()).toMatchObject({ success: true, creditsGained: quiet.pay });
  });

  it("does not start a run when the fine is no longer the one shown", async () => {
    const response = await post({ run: big.key, fine: 20 });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ credits: 5_000 });
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("refuses an unknown run, an old page and a tired pilot", async () => {
    expect((await post({ run: "jackpot", fine: 0 })).status).toBe(400);
    expect((await post({})).status).toBe(400);
    mocks.getOrCreatePilotState.mockResolvedValue(pilot({ motivation: big.motivation - 1 }));
    expect((await post({ run: big.key, fine: 150 })).status).toBe(400);
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });
});
