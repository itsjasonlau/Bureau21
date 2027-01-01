import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, create } = vi.hoisted(() => ({ findUnique: vi.fn(), create: vi.fn() }));
// A password account: its display name is the pilot name typed at sign-up.
vi.mock("@/lib/prisma", () => {
  const prisma = {
    pilotState: { findUnique, create },
    user: { findUnique: vi.fn(async () => ({ hashedPassword: "hash" })) },
    $transaction: (run: (tx: unknown) => unknown) => run(prisma),
  };
  return { prisma };
});

import { getOrCreatePilotState } from "@/lib/game-state";

const PILOT = { id: "p1", userId: "u1", callsign: "Ace" };

function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
  });
}

beforeEach(() => {
  findUnique.mockReset();
  create.mockReset();
});

describe("getOrCreatePilotState", () => {
  it("returns an existing pilot with one read and no write", async () => {
    findUnique.mockResolvedValueOnce(PILOT);
    await expect(getOrCreatePilotState("u1", "Ace")).resolves.toBe(PILOT);
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(findUnique).toHaveBeenCalledWith({ where: { userId: "u1" }, include: undefined });
    expect(create).not.toHaveBeenCalled();
  });

  it("only joins the relations the caller asks for", async () => {
    findUnique.mockResolvedValueOnce({ ...PILOT, inventory: [] });
    await getOrCreatePilotState("u1", "Ace", { inventory: true });
    expect(findUnique).toHaveBeenCalledWith({ where: { userId: "u1" }, include: { inventory: true } });
  });

  it("creates a missing pilot, then reads it back", async () => {
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(PILOT);
    create.mockResolvedValueOnce({ id: "p1" });
    await expect(getOrCreatePilotState("u1", "  Ace  ")).resolves.toBe(PILOT);
    expect(create.mock.calls[0][0].data).toMatchObject({ userId: "u1", callsign: "Ace" });
  });

  it("creates the pilot with the docking bay and the drill ready to use", async () => {
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(PILOT);
    create.mockResolvedValueOnce({ id: "p1" });
    await getOrCreatePilotState("u1", "Ace");
    expect(create.mock.calls[0][0].data).toMatchObject({ lastDockAt: new Date(0), lastFabAt: new Date(0) });
  });

  it("re-reads the winner's row when a parallel request created it first (P2002)", async () => {
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(PILOT);
    create.mockRejectedValueOnce(uniqueViolation());
    await expect(getOrCreatePilotState("u1", "Ace")).resolves.toBe(PILOT);
  });

  it("rethrows errors that are not a unique violation", async () => {
    findUnique.mockResolvedValueOnce(null);
    create.mockRejectedValueOnce(new Error("db down"));
    await expect(getOrCreatePilotState("u1", "Ace")).rejects.toThrow("db down");
  });
});
