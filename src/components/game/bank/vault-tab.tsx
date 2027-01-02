"use client";

import { useState } from "react";
import { amountOf, quickAmounts, whole } from "@/components/game/sheet/amount";
import { AmountField, ChoiceList, Facts, SheetNote } from "@/components/game/sheet/sheet-parts";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { depositBlock, withdrawBlock, withdrawal } from "./bank-math";
import type { BankDesk } from "./use-bank";

type Way = "deposit" | "withdraw";

/** Putting credits into the vault, or taking them out. */
export function VaultTab({ desk }: { desk: BankDesk }) {
  const { credits, bank, loan, treasury } = desk.accounts;
  const [way, setWay] = useState<Way>(credits < 1 && bank > 0 ? "withdraw" : "deposit");
  const [text, setText] = useState("");
  const amount = amountOf(text);
  const isIn = way === "deposit";
  const free = Math.max(0, bank - Math.max(0, loan));
  const { fee, received } = withdrawal(amount);
  const reason = isIn ? depositBlock(amount, credits) : withdrawBlock(amount, bank, loan);

  return (
    <>
      <Paper form="Form 50" subject="Vault request">
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2 md:gap-8">
            <div className="space-y-5">
              <ChoiceList<Way>
                legend="What do you want to do?"
                name="vault-way"
                value={way}
                onChange={(next) => { setWay(next); setText(""); desk.clear(); }}
                options={[{ value: "deposit", label: "Put credits in", note: "Free" }, { value: "withdraw", label: "Take credits out", note: "2.5% fee" }]}
              />
              <AmountField
                label="How many credits?"
                hint={isIn ? `You carry ${whole(credits)}` : `You can take out ${whole(free)}`}
                value={text}
                onChange={setText}
                quick={quickAmounts(isIn ? credits : free)}
              />
            </div>
            <div className="space-y-4">
              <Facts
                rows={isIn
                  ? [{ label: "Fee", value: "None" }, { label: "Goes into the vault", value: whole(amount) }]
                  : [{ label: "Leaves the vault", value: whole(amount) }, { label: "Fee, 2.5% rounded up", value: whole(fee) }, { label: "You get", value: whole(received) }]}
              />
              <ActionButton variant="primary" block onClick={() => desk.ask(way, amount)} disabled={reason !== null} loading={desk.busy !== null} loadingLabel="One moment">
                {isIn ? `Put in ${whole(amount)}` : `Take out ${whole(amount)}`}
              </ActionButton>
              <SheetNote error={desk.error} reason={reason} />
            </div>
          </div>
        </div>
      </Paper>
      {treasury > 0 ? <p className="mt-3 text-[14px] text-ink-muted">All pilots together have paid this bank {whole(treasury)} credits in fees and penalties.</p> : null}
    </>
  );
}
