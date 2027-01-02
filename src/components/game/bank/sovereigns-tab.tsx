"use client";

import { useState } from "react";
import { amountOf, quickAmounts, whole } from "@/components/game/sheet/amount";
import { AmountField, ChoiceList, Facts, SheetNote } from "@/components/game/sheet/sheet-parts";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { buyBlock, sellBlock } from "./bank-math";
import type { BankDesk } from "./use-bank";

type Way = "buy_tokens" | "sell_tokens";

interface SovereignsTabProps { desk: BankDesk; buyRate: number; sellRate: number; hasVentureCard: boolean }

/** Credits to Sovereigns and back. */
export function SovereignsTab({ desk, buyRate, sellRate, hasVentureCard }: SovereignsTabProps) {
  const { credits, tokens } = desk.accounts;
  const [way, setWay] = useState<Way>("buy_tokens");
  const [text, setText] = useState("");
  const amount = amountOf(text);
  const isBuying = way === "buy_tokens";
  const reason = isBuying ? buyBlock(amount, credits, buyRate) : sellBlock(amount, tokens);
  const most = isBuying ? Math.floor(credits / buyRate) : tokens;

  return (
    <Paper form="Form 54" subject="Sovereign exchange">
      <div className="space-y-5">
        <p className="text-[16px]">
          Sovereigns are only used for investments. {hasVentureCard ? "You make those at the Wealth desk." : "You need a Centurion Venture Card to make one."}
        </p>
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <div className="space-y-5">
            <ChoiceList<Way>
              legend="What do you want to do?"
              name="sovereign-way"
              value={way}
              onChange={(next) => { setWay(next); setText(""); desk.clear(); }}
              options={[{ value: "buy_tokens", label: "Buy", note: `${buyRate} credits each` }, { value: "sell_tokens", label: "Sell", note: `${sellRate} credits each` }]}
            />
            <AmountField label="How many Sovereigns?" hint={isBuying ? `You carry enough for ${whole(most)}` : `You have ${whole(most)}`} value={text} onChange={setText} quick={quickAmounts(most)} />
          </div>
          <div className="space-y-4">
            <Facts rows={[isBuying ? { label: "You pay, in credits", value: whole(amount * buyRate) } : { label: "You get, in credits", value: whole(amount * sellRate) }]} />
            <ActionButton variant="primary" block onClick={() => desk.ask(way, amount)} disabled={reason !== null} loading={desk.busy !== null} loadingLabel="One moment">
              {isBuying ? "Buy" : "Sell"} {whole(amount)}
            </ActionButton>
            <SheetNote error={desk.error} reason={reason} />
          </div>
        </div>
      </div>
    </Paper>
  );
}
