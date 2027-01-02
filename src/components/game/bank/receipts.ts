import { whole } from "@/components/game/sheet/amount";
import { GAME_CONSTANTS } from "@/lib/constants";
import { earlyExit, withdrawal } from "./bank-math";
import type { Accounts, BankAction, WealthAction } from "./types";

export interface ReceiptLine { label: string; value: string }
export interface BankReceipt { title: string; stamp: string; lines: readonly ReceiptLine[]; note?: string }

const change = (before: number, after: number) => whole(Math.abs(after - before));

/**
 * What just happened. Carried credits also move in fights and on other pages,
 * so amounts come from the request and never from the change in what is carried.
 */
export function bankReceipt(action: BankAction, amount: number, before: Accounts, after: Accounts, sentTo = ""): BankReceipt {
  const carry = { label: "You carry", value: whole(after.credits) };
  const vault = { label: "In the vault", value: whole(after.bank) };
  const sovereigns = { label: "Your Sovereigns", value: whole(after.tokens) };
  const byVault = change(before.bank, after.bank);

  switch (action) {
    case "deposit": return { title: `${whole(amount)} credits are in the vault`, stamp: "Stored", lines: [carry, vault] };
    case "withdraw": return { title: `You took out ${whole(withdrawal(amount).received)} credits`, stamp: "Paid", lines: [carry, vault], note: "These can be lost in a fight again." };
    case "transfer": return { title: `${whole(amount)} credits sent to ${sentTo}`, stamp: "Sent", lines: [carry] };
    case "take_loan": return { title: `You borrowed ${whole(amount)} credits`, stamp: "Approved", lines: [carry, { label: "You owe", value: whole(after.loan) }] };
    case "repay_loan": return after.loan > 0
      ? { title: `You paid back ${change(before.loan, after.loan)} credits`, stamp: "Received", lines: [carry, { label: "You still owe", value: whole(after.loan) }] }
      : { title: "Your loan is paid off", stamp: "Cleared", lines: [carry, { label: "You owe", value: "0" }] };
    case "buy_bond": return { title: `You bought a bond for ${whole(amount)} credits`, stamp: "Issued", lines: [vault] };
    case "claim_yield": return { title: `${byVault} credits of interest paid`, stamp: "Paid", lines: [vault] };
    case "collect_bond": return { title: `Your bond paid ${byVault} credits`, stamp: "Paid", lines: [vault] };
    case "early_withdraw_bond": return { title: `You got ${whole(earlyExit(before.bondAmount).payout)} credits back`, stamp: "Closed", lines: [vault] };
    case "buy_tokens": return { title: `You bought ${whole(amount)} Sovereigns`, stamp: "Approved", lines: [{ label: "You paid", value: whole(amount * GAME_CONSTANTS.TOKEN_BUY_RATE) }, sovereigns, carry] };
    case "sell_tokens": return { title: `You sold ${whole(amount)} Sovereigns`, stamp: "Paid", lines: [{ label: "You got", value: whole(amount * GAME_CONSTANTS.TOKEN_SELL_RATE) }, sovereigns, carry] };
  }
}

export function wealthReceipt(action: WealthAction, before: Accounts, after: Accounts): BankReceipt {
  const lines = [{ label: "Your Sovereigns", value: whole(after.tokens) }];
  const by = change(before.tokens, after.tokens);
  switch (action) {
    case "buy_investment": return { title: `You invested ${by} Sovereigns`, stamp: "Issued", lines };
    case "claim_yield": return { title: `${by} Sovereigns of interest paid`, stamp: "Paid", lines };
    case "collect_investment": return { title: `Your investment paid ${by} Sovereigns`, stamp: "Paid", lines };
    case "early_withdraw": return { title: `You got ${by} Sovereigns back`, stamp: "Closed", lines };
  }
}
