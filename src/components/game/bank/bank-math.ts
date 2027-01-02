import { countOf, whole } from "@/components/game/sheet/amount";
import { DAY_MS, claimYield, claimedDays, elapsedDays, maturityPayout, type YieldPosition } from "@/lib/interest";
import type { Accounts, BankAnswer, WealthPosition } from "./types";

/*
 * What the bank will charge and pay, worked out the same way as
 * src/app/api/game/bank/route.ts and src/app/api/game/wealth/route.ts.
 * The server has the last word; this only tells the player before the press.
 */

export const LOAN_MIN_BANK = 20;
export const BOND_MIN = 100;
export const WEALTH_MIN = 500;
export const WEALTH_MAX = 3_000_000;
export const WEALTH_SLOTS = 5;

export interface Term { days: number; rate: number }

export const BOND_TERMS: readonly Term[] = [
  { days: 7, rate: 1 },
  { days: 14, rate: 2.25 },
  { days: 30, rate: 5 },
  { days: 45, rate: 7.5 },
  { days: 60, rate: 11 },
  { days: 90, rate: 15 },
  { days: 180, rate: 20 },
  { days: 365, rate: 25 },
];

export const WEALTH_TERMS: readonly (Term & { name: string })[] = [
  { days: 7, rate: 2, name: "Treasury Notes" },
  { days: 14, rate: 5, name: "Municipal Bonds" },
  { days: 30, rate: 13, name: "Blue-Chip Real Estate" },
  { days: 45, rate: 22, name: "Private Credit" },
  { days: 60, rate: 33, name: "Hedge Fund LP" },
  { days: 90, rate: 55, name: "Private Equity" },
  { days: 180, rate: 125, name: "Venture Capital" },
  { days: 365, rate: 275, name: "Sovereign Wealth Fund" },
];

export function withdrawal(amount: number): { fee: number; received: number } {
  const fee = Math.ceil(amount * 0.025);
  return { fee, received: amount - fee };
}

export const loanLimit = (bank: number): number => Math.max(0, Math.floor(bank * 0.05));
export const loanOwed = (amount: number): number => Math.ceil(amount * 1.069);

/** Leaving a bond or investment early costs 15% of what was put in. */
export function earlyExit(principal: number): { penalty: number; payout: number } {
  const penalty = Math.floor(principal * 0.15);
  return { penalty, payout: principal - penalty };
}

export const termYield = (amount: number, rate: number): number => Math.floor((amount * rate) / 100);

const NO_AMOUNT = "Type an amount first.";

export function depositBlock(amount: number, credits: number): string | null {
  if (credits < 1) return "You carry no credits to put in.";
  if (amount < 1) return NO_AMOUNT;
  return amount > credits ? `You only carry ${whole(credits)}.` : null;
}

export function withdrawBlock(amount: number, bank: number, loan: number): string | null {
  if (bank < 1) return "Your vault is empty.";
  const free = Math.max(0, bank - Math.max(0, loan));
  if (free < 1) return "The bank is holding all of it until you pay back your loan.";
  if (amount < 1) return NO_AMOUNT;
  if (amount > bank) return `You only have ${whole(bank)} in the vault.`;
  return amount > free ? `You can take out ${whole(free)}. The rest is held until you pay back your loan.` : null;
}

export function sendBlock(amount: number, credits: number, name: string): string | null {
  if (!name.trim()) return "Type the pilot's name first.";
  if (amount < 1) return NO_AMOUNT;
  return amount > credits ? `You only carry ${whole(credits)}.` : null;
}

export function borrowBlock(amount: number, bank: number): string | null {
  if (bank < LOAN_MIN_BANK) return `You need at least ${LOAN_MIN_BANK} credits in the vault to borrow.`;
  if (amount < 1) return NO_AMOUNT;
  return amount > loanLimit(bank) ? `The most you can borrow now is ${whole(loanLimit(bank))}.` : null;
}

export function repayBlock(amount: number, credits: number): string | null {
  if (credits < 1) return "You carry no credits. Take some out of the vault first.";
  if (amount < 1) return NO_AMOUNT;
  return amount > credits ? `You only carry ${whole(credits)}.` : null;
}

export function bondBlock(amount: number, bank: number): string | null {
  if (bank < BOND_MIN) return `You need at least ${BOND_MIN} credits in the vault to buy a bond.`;
  if (amount < BOND_MIN) return `The smallest bond is ${BOND_MIN} credits.`;
  return amount > bank ? `You only have ${whole(bank)} in the vault.` : null;
}

export function buyBlock(amount: number, credits: number, rate: number): string | null {
  if (credits < rate) return `One Sovereign costs ${rate} credits and you carry ${whole(credits)}.`;
  if (amount < 1) return NO_AMOUNT;
  return amount * rate > credits ? `You carry enough for ${whole(Math.floor(credits / rate))}.` : null;
}

export function sellBlock(amount: number, tokens: number): string | null {
  if (tokens < 1) return "You have no Sovereigns to sell.";
  if (amount < 1) return NO_AMOUNT;
  return amount > tokens ? `You only have ${whole(tokens)}.` : null;
}

export function investBlock(amount: number, accounts: Pick<Accounts, "tokens" | "hasLimitlessCard">, isTaken: boolean): string | null {
  if (isTaken) return "You already have one of these. Pick another.";
  if (accounts.tokens < WEALTH_MIN) return `You need at least ${WEALTH_MIN} Sovereigns. You have ${whole(accounts.tokens)}.`;
  if (amount < WEALTH_MIN) return `The smallest investment is ${WEALTH_MIN} Sovereigns.`;
  if (!accounts.hasLimitlessCard && amount > WEALTH_MAX) return `The largest investment is ${whole(WEALTH_MAX)} Sovereigns.`;
  return amount > accounts.tokens ? `You only have ${whole(accounts.tokens)} Sovereigns.` : null;
}

export function bondPosition(a: Accounts): YieldPosition | null {
  if (a.bondAmount <= 0 || a.bondDays <= 0 || !a.bondCreatedAt || !a.bondLastClaimedAt) return null;
  return { principal: a.bondAmount, ratePct: a.bondRate, termDays: a.bondDays, createdAt: new Date(a.bondCreatedAt), lastClaimedAt: new Date(a.bondLastClaimedAt) };
}

export function wealthPosition(p: WealthPosition): YieldPosition {
  return { principal: p.amount, ratePct: p.rate, termDays: p.days, createdAt: new Date(p.createdAt), lastClaimedAt: new Date(p.lastClaimedAt) };
}

export interface Standing {
  isReady: boolean;
  /** What can be claimed now. */
  claim: number;
  claimDays: number;
  /** What collecting pays once it is ready. */
  payout: number;
  daysDone: number;
  /** When the next day of interest is added, or null when all of it has been. */
  nextPayAt: Date | null;
}

/** Where a bond or investment stands at `now`. */
export function standing(position: YieldPosition, maturesAt: Date, now: Date): Standing {
  const { days, amount } = claimYield(position, now);
  const daysDone = elapsedDays(position.createdAt, now, position.termDays);
  const nextDay = Math.max(daysDone, claimedDays(position)) + 1;
  return {
    isReady: maturesAt.getTime() <= now.getTime(),
    claim: amount,
    claimDays: days,
    payout: position.principal + maturityPayout(position).remainingYield,
    daysDone,
    nextPayAt: nextDay > position.termDays ? null : new Date(position.createdAt.getTime() + nextDay * DAY_MS),
  };
}

export const daysLeft = (term: number, done: number): string => `${countOf(Math.max(0, term - done), "day")} left`;

/** The accounts after an answer. Fields the server left out keep their value. */
export function withAnswer(before: Accounts, data: BankAnswer): Accounts {
  return {
    credits: data.credits ?? before.credits,
    bank: data.creditsBank ?? before.bank,
    tokens: data.tokens ?? before.tokens,
    loan: data.loanAmount ?? before.loan,
    bondAmount: data.bondAmount ?? before.bondAmount,
    bondRate: data.bondRate ?? before.bondRate,
    bondDays: data.bondDays ?? before.bondDays,
    bondMaturesAt: data.bondMaturesAt === undefined ? before.bondMaturesAt : data.bondMaturesAt,
    bondCreatedAt: data.bondCreatedAt === undefined ? before.bondCreatedAt : data.bondCreatedAt,
    bondLastClaimedAt: data.bondLastClaimedAt === undefined ? before.bondLastClaimedAt : data.bondLastClaimedAt,
    treasury: before.treasury + (data.fee ?? 0),
    positions: data.investments ?? before.positions,
    hasLimitlessCard: data.hasLimitlessCard ?? before.hasLimitlessCard,
  };
}
