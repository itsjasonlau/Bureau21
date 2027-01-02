import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { totalFights } from "@/lib/house/fight-record";

const fight = (result: string, xpGained: number, creditsGained: number) => ({ result, xpGained, creditsGained });

describe("totalFights", () => {
  it("counts wins, losses and draws apart and adds up what they paid", () => {
    const totals = totalFights([fight("win", 300, 120), fight("loss", 20, 0), fight("stalemate", 50, 10), fight("win", 100, 40)]);
    expect(totals).toEqual({ fights: 4, won: 2, lost: 1, drawn: 1, xp: 470, credits: 170 });
  });

  it("is all zeros before the first fight", () => {
    expect(totalFights([])).toEqual({ fights: 0, won: 0, lost: 0, drawn: 0, xp: 0, credits: 0 });
  });
});
