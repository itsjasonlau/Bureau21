"use client";

import { useState } from "react";
import { amountOf, countOf, quickAmounts, whole } from "@/components/game/sheet/amount";
import { AmountField, ChoiceList, Facts, SheetNote } from "@/components/game/sheet/sheet-parts";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { WEALTH_MAX, WEALTH_MIN, WEALTH_SLOTS, WEALTH_TERMS, investBlock, termYield } from "./bank-math";
import type { BankDesk } from "./use-bank";

interface WealthTabProps { desk: BankDesk; onGetSovereigns: () => void }

/** A new investment. The ones already running are listed under it. */
export function WealthTab({ desk, onGetSovereigns }: WealthTabProps) {
  const { tokens, positions, hasLimitlessCard } = desk.accounts;
  const isTaken = (days: number) => positions.some((position) => position.days === days);
  const [picked, setPicked] = useState(30);
  const [text, setText] = useState("");
  // The one picked may have been opened since; then the first free one stands in.
  const days = isTaken(picked) ? (WEALTH_TERMS.find((term) => !isTaken(term.days))?.days ?? picked) : picked;
  const term = WEALTH_TERMS.find((option) => option.days === days) ?? WEALTH_TERMS[2];
  const amount = amountOf(text);
  const interest = termYield(amount, term.rate);
  const reason = investBlock(amount, desk.accounts, isTaken(days));

  if (positions.length >= WEALTH_SLOTS) {
    return (
      <Paper form="Form 55" subject="Investment request">
        <p className="text-[20px] font-semibold">You have {WEALTH_SLOTS} investments, which is the most allowed.</p>
        <p className="mt-1 text-[14px]">Collect or close one below to open another.</p>
        <SheetNote error={desk.error} />
      </Paper>
    );
  }

  return (
    <Paper form="Form 55" subject="Investment request">
      <div className="space-y-5">
        <p className="text-[16px]">Lock Sovereigns for a set time and they earn interest every day. You can have {WEALTH_SLOTS} at once, one of each kind.</p>
        <ChoiceList
          legend="Which one?"
          name="wealth-days"
          value={days}
          onChange={setPicked}
          className="grid-cols-1 sm:grid-cols-2"
          options={WEALTH_TERMS.map((option) => ({
            value: option.days,
            label: option.name,
            note: isTaken(option.days) ? "You have this one" : countOf(option.days, "day"),
            detail: `${option.rate}%`,
            isDisabled: isTaken(option.days),
          }))}
        />
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <AmountField label="How many Sovereigns?" hint={`You have ${whole(tokens)}`} value={text} onChange={setText} quick={quickAmounts(hasLimitlessCard ? tokens : Math.min(tokens, WEALTH_MAX), WEALTH_MIN)} />
          <div className="space-y-4">
            <Facts rows={[
              { label: "You lock", value: whole(amount) },
              { label: `Interest over ${term.days} days`, value: `+${whole(interest)}` },
              { label: "You end up with", value: whole(amount + interest) },
            ]} />
            <div className="flex flex-col gap-2 sm:flex-row">
              <ActionButton variant="primary" className="sm:flex-1" onClick={() => desk.askWealth("buy_investment", amount, { investmentDays: days })} disabled={reason !== null || desk.isHeld("buy_investment:")} loading={desk.busy === "buy_investment:"} loadingLabel="One moment">
                Invest {whole(amount)}
              </ActionButton>
              {tokens < WEALTH_MIN ? <ActionButton onClick={onGetSovereigns} disabled={desk.busy !== null}>Buy Sovereigns</ActionButton> : null}
          </div>
          <SheetNote error={desk.error} reason={reason ?? "Leaving early costs 15% of what you lock."} />
        </div>
        </div>
        {hasLimitlessCard ? <p className="text-[14px]">Your Nexus Limitless Yield card lets you invest more than {whole(WEALTH_MAX)} at once.</p> : null}
      </div>
    </Paper>
  );
}
