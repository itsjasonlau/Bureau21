"use client";

import { useState } from "react";
import { amountOf, quickAmounts, whole } from "@/components/game/sheet/amount";
import { AmountField, Facts, SheetNote } from "@/components/game/sheet/sheet-parts";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { borrowBlock, loanLimit, loanOwed, repayBlock } from "./bank-math";
import type { BankDesk } from "./use-bank";

export function LoanTab({ desk }: { desk: BankDesk }) {
  return desk.accounts.loan > 0 ? <Repay desk={desk} /> : <Borrow desk={desk} />;
}

function Borrow({ desk }: { desk: BankDesk }) {
  const { bank } = desk.accounts;
  const [text, setText] = useState("");
  const amount = amountOf(text);
  const limit = loanLimit(bank);
  const owed = loanOwed(amount);
  const reason = borrowBlock(amount, bank);

  return (
    <Paper form="Form 52" subject="Loan request">
      <div className="space-y-5">
        <p className="text-[16px]">You can borrow up to 5% of what is in your vault. You pay back 6.9% more than you borrow, and there is no deadline.</p>
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <AmountField label="How many credits?" hint={`Up to ${whole(limit)}`} value={text} onChange={setText} quick={quickAmounts(limit)} />
          <div className="space-y-4">
            <Facts rows={[{ label: "You get now", value: whole(amount) }, { label: "You pay back", value: whole(owed) }, { label: "Held in your vault until then", value: whole(owed) }]} />
            <ActionButton variant="primary" block onClick={() => desk.ask("take_loan", amount)} disabled={reason !== null} loading={desk.busy === "take_loan"} loadingLabel="One moment">
              Borrow {whole(amount)}
            </ActionButton>
            <SheetNote error={desk.error} reason={reason} />
          </div>
        </div>
      </div>
    </Paper>
  );
}

function Repay({ desk }: { desk: BankDesk }) {
  const { credits, loan } = desk.accounts;
  const [text, setText] = useState("");
  const amount = amountOf(text);
  const paid = Math.min(amount, loan);
  const reason = repayBlock(amount, credits);

  return (
    <Paper form="Form 52" subject="Loan">
      <div className="space-y-5">
        <div>
          <p className="text-[14px]">You owe</p>
          <p className="text-[28px] font-semibold leading-tight tabular-nums">{whole(loan)}</p>
          <p className="mt-1 text-[14px]">The bank holds this much of your vault until you pay it back.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <AmountField label="How much do you want to pay?" hint={`You carry ${whole(credits)}`} value={text} onChange={setText} quick={quickAmounts(Math.min(loan, credits))} />
          <div className="space-y-4">
            <Facts rows={[{ label: "You still owe after this", value: whole(loan - paid) }]} />
            <ActionButton variant="primary" block onClick={() => desk.ask("repay_loan", amount)} disabled={reason !== null} loading={desk.busy === "repay_loan"} loadingLabel="One moment">
              Pay back {whole(paid)}
            </ActionButton>
            <SheetNote error={desk.error} reason={reason} />
          </div>
        </div>
      </div>
    </Paper>
  );
}
