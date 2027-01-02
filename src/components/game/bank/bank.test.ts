import { describe, expect, it } from "vitest";
import { cleanAmount, quickAmounts, waitText } from "@/components/game/sheet/amount";
import { DAY_MS } from "@/lib/interest";
import { borrowBlock, depositBlock, earlyExit, investBlock, loanOwed, repayBlock, standing, withAnswer, withdrawBlock, withdrawal } from "./bank-math";
import { bankReceipt } from "./receipts";
import type { Accounts } from "./types";

const ACCOUNTS: Accounts = {
  credits: 1000, bank: 2000, tokens: 50, loan: 0, bondAmount: 0, bondRate: 0, bondDays: 0,
  bondMaturesAt: null, bondCreatedAt: null, bondLastClaimedAt: null, treasury: 10, positions: [], hasLimitlessCard: false,
};

describe("amount box", () => {
  it("keeps digits only and drops leading zeros", () => {
    expect(cleanAmount("0012,5a")).toBe("125");
    expect(cleanAmount("0")).toBe("0");
    expect(cleanAmount("-3.5")).toBe("35");
  });

  it("offers shares without zeros or repeats", () => {
    expect(quickAmounts(1000).map((q) => q.value)).toEqual([250, 500, 1000]);
    expect(quickAmounts(1).map((q) => q.value)).toEqual([1]);
    expect(quickAmounts(0)).toEqual([]);
    expect(quickAmounts(150, 100).map((q) => q.value)).toEqual([150]);
  });

  it("writes a wait in minutes and seconds", () => {
    expect(waitText(245)).toBe("4 min 05 s");
    expect(waitText(9)).toBe("9 s");
  });
});

describe("bank sums match the server", () => {
  it("rounds the withdrawal fee up", () => {
    expect(withdrawal(100)).toEqual({ fee: 3, received: 97 });
  });

  it("rounds what a loan costs up, and an early exit down", () => {
    expect(loanOwed(100)).toBe(107);
    expect(earlyExit(1001)).toEqual({ penalty: 150, payout: 851 });
  });
});

describe("why a button is off", () => {
  it("lets a valid request through", () => {
    expect(depositBlock(1000, 1000)).toBeNull();
    expect(withdrawBlock(2000, 2000, 0)).toBeNull();
    expect(borrowBlock(100, 2000)).toBeNull();
    expect(repayBlock(5, 5)).toBeNull();
  });

  it("holds back as much of the vault as the loan", () => {
    expect(withdrawBlock(1900, 2000, 100)).toBeNull();
    expect(withdrawBlock(1901, 2000, 100)).toContain("1,900");
  });

  it("caps an investment unless the pilot has the card", () => {
    const rich = { tokens: 9_000_000, hasLimitlessCard: false };
    expect(investBlock(3_000_001, rich, false)).toContain("3,000,000");
    expect(investBlock(3_000_001, { ...rich, hasLimitlessCard: true }, false)).toBeNull();
    expect(investBlock(500, rich, true)).toContain("already");
  });
});

describe("standing", () => {
  const start = new Date("2027-01-01T05:00:00Z");
  const position = { principal: 1000, ratePct: 7, termDays: 7, createdAt: start, lastClaimedAt: start };
  const end = new Date(start.getTime() + 7 * DAY_MS);

  it("names the time of the next day of interest", () => {
    const at = standing(position, end, new Date(start.getTime() + 1.5 * DAY_MS));
    expect(at).toMatchObject({ isReady: false, claim: 10, claimDays: 1, daysDone: 1 });
    expect(at.nextPayAt).toEqual(new Date(start.getTime() + 2 * DAY_MS));
  });

  it("pays only the interest that was not claimed", () => {
    const claimed = { ...position, lastClaimedAt: new Date(start.getTime() + 2 * DAY_MS) };
    expect(standing(claimed, end, end)).toMatchObject({ isReady: true, payout: 1050, nextPayAt: null });
  });
});

describe("after an answer", () => {
  it("clears a bond but keeps what the server left out", () => {
    const withBond = { ...ACCOUNTS, bondAmount: 500, bondMaturesAt: "2027-01-08T00:00:00.000Z" };
    const after = withAnswer(withBond, { creditsBank: 2425, bondAmount: 0, bondMaturesAt: null });
    expect(after).toMatchObject({ credits: 1000, bank: 2425, bondAmount: 0, bondMaturesAt: null, treasury: 10 });
  });

  it("says what was paid even when other credits came in meanwhile", () => {
    const after = withAnswer(ACCOUNTS, { credits: 1000 - 80 + 300, tokens: 60 });
    const receipt = bankReceipt("buy_tokens", 10, ACCOUNTS, after);
    expect(receipt.title).toBe("You bought 10 Sovereigns");
    expect(receipt.lines[0]).toEqual({ label: "You paid", value: "80" });
  });

  it("takes the fee off what the receipt says you got", () => {
    const after = withAnswer(ACCOUNTS, { credits: 1097, creditsBank: 1900, fee: 3 });
    expect(after.treasury).toBe(13);
    expect(bankReceipt("withdraw", 100, ACCOUNTS, after).title).toBe("You took out 97 credits");
  });
});
