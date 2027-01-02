"use client";

import { useEffect, useState } from "react";
import { withAnswer } from "./bank-math";
import { bankReceipt, wealthReceipt, type BankReceipt } from "./receipts";
import type { Accounts, BankAction, BankAnswer, WealthAction } from "./types";

/** Actions without an amount still carry one, as they always have. The server ignores it. */
const UNUSED_BANK_AMOUNT = 100;
const UNUSED_WEALTH_AMOUNT = 500;

async function post(url: string, body: Record<string, unknown>): Promise<{ isOk: boolean; data: BankAnswer }> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { isOk: res.ok, data: await res.json() };
}

export interface BankDesk {
  accounts: Accounts;
  /** What is being sent now, such as "deposit". */
  busy: string | null;
  /** True while another request is running, so this one would be ignored. */
  isHeld: (key: string) => boolean;
  error: string | null;
  receipt: BankReceipt | null;
  ask: (action: BankAction, amount?: number, extra?: { recipientCallsign?: string; bondDays?: number }) => Promise<void>;
  askWealth: (action: WealthAction, amount?: number, extra?: { investmentId?: string; investmentDays?: number }) => Promise<void>;
  clear: () => void;
}

export function useBank(initial: Accounts, hasVentureCard: boolean): BankDesk {
  const [accounts, setAccounts] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BankReceipt | null>(null);

  // The page may have been rendered before the card was bought.
  useEffect(() => {
    if (!hasVentureCard) return; // the wealth desk answers 403 without the card
    post("/api/game/wealth", { action: "check_status" })
      .then(({ data }) => {
        if (typeof data.hasLimitlessCard === "boolean") setAccounts((now) => ({ ...now, hasLimitlessCard: data.hasLimitlessCard === true }));
      })
      .catch((err) => console.warn("[bank] card check failed, keeping what the page loaded with", err));
  }, [hasVentureCard]);

  async function send(key: string, url: string, body: Record<string, unknown>, describe: (after: Accounts, data: BankAnswer) => BankReceipt) {
    if (busy) return;
    setBusy(key);
    setError(null);
    setReceipt(null);
    try {
      const { isOk, data } = await post(url, body);
      if (!isOk) {
        setError(data.error ?? "The bank could not do that. Try again.");
        return;
      }
      const after = withAnswer(accounts, data);
      setAccounts(after);
      setReceipt(describe(after, data));
    } catch {
      setError("Connection error. Reload the page to check your balance before you try again.");
    } finally {
      setBusy(null);
    }
  }

  return {
    accounts,
    busy,
    isHeld: (key) => busy !== null && busy !== key,
    error,
    receipt,
    ask: (action, amount = UNUSED_BANK_AMOUNT, extra = {}) =>
      send(action, "/api/game/bank", { action, amount, ...extra }, (after, data) => bankReceipt(action, amount, accounts, after, data.sentTo ?? extra.recipientCallsign?.trim())),
    askWealth: (action, amount = UNUSED_WEALTH_AMOUNT, extra = {}) =>
      send(`${action}:${extra.investmentId ?? ""}`, "/api/game/wealth", { action, amount, ...extra }, (after) => wealthReceipt(action, accounts, after)),
    clear: () => {
      setError(null);
      setReceipt(null);
    },
  };
}
