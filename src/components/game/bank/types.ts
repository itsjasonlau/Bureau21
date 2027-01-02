export interface WealthPosition {
  id: string;
  name: string;
  amount: number;
  rate: number;
  days: number;
  createdAt: string;
  maturesAt: string;
  lastClaimedAt: string;
}

/** Everything the bank holds or owes for one pilot. */
export interface Accounts {
  /** Credits the pilot carries. */
  credits: number;
  /** Credits in the vault. */
  bank: number;
  /** Sovereigns. */
  tokens: number;
  loan: number;
  bondAmount: number;
  bondRate: number;
  bondDays: number;
  bondMaturesAt: string | null;
  bondCreatedAt: string | null;
  bondLastClaimedAt: string | null;
  treasury: number;
  positions: readonly WealthPosition[];
  hasLimitlessCard: boolean;
}

export type BankAction =
  | "deposit"
  | "withdraw"
  | "transfer"
  | "take_loan"
  | "repay_loan"
  | "buy_bond"
  | "claim_yield"
  | "collect_bond"
  | "early_withdraw_bond"
  | "buy_tokens"
  | "sell_tokens";

export type WealthAction = "buy_investment" | "claim_yield" | "collect_investment" | "early_withdraw";

/** The fields a bank or wealth answer may carry. */
export interface BankAnswer {
  error?: string;
  message?: string;
  /** The pilot a transfer went to, as the game spells the name. */
  sentTo?: string;
  credits?: number;
  creditsBank?: number;
  tokens?: number;
  loanAmount?: number;
  bondAmount?: number;
  bondRate?: number;
  bondDays?: number;
  bondMaturesAt?: string | null;
  bondCreatedAt?: string | null;
  bondLastClaimedAt?: string | null;
  fee?: number;
  investments?: WealthPosition[];
  hasLimitlessCard?: boolean;
}

export type BankTab = "vault" | "send" | "loan" | "bond" | "sovereigns" | "wealth";
