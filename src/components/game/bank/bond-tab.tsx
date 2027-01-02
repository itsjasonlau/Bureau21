"use client";

import { useState } from "react";
import { formatGameDateTime, formatGameDate } from "@/components/format";
import { amountOf, countOf, quickAmounts, whole } from "@/components/game/sheet/amount";
import { AmountField, ChoiceList, Facts, SheetNote } from "@/components/game/sheet/sheet-parts";
import { ActionButton } from "@/components/ui/action-button";
import { Paper, Stamp } from "@/components/ui/paper";
import { BOND_TERMS, bondBlock, bondPosition, daysLeft, earlyExit, standing, termYield } from "./bank-math";
import type { BankDesk } from "./use-bank";

interface BondTabProps { desk: BankDesk; now: number }

export function BondTab({ desk, now }: BondTabProps) {
  return desk.accounts.bondAmount > 0 ? <Certificate desk={desk} now={now} /> : <BuyBond desk={desk} />;
}

function BuyBond({ desk }: { desk: BankDesk }) {
  const { bank } = desk.accounts;
  const [days, setDays] = useState(30);
  const [text, setText] = useState("");
  const amount = amountOf(text);
  const term = BOND_TERMS.find((option) => option.days === days) ?? BOND_TERMS[2];
  const interest = termYield(amount, term.rate);
  const reason = bondBlock(amount, bank);

  return (
    <Paper form="Form 53" subject="Bond request">
      <div className="space-y-5">
        <p className="text-[16px]">Lock credits from your vault for a set time and the bank pays you interest every day. You can have one bond at a time.</p>
        <ChoiceList
          legend="For how long?"
          name="bond-days"
          value={days}
          onChange={setDays}
          className="grid-cols-2 sm:grid-cols-4"
          options={BOND_TERMS.map((option) => ({ value: option.days, label: countOf(option.days, "day"), note: `${option.rate}%` }))}
        />
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <AmountField label="How many credits?" hint={`In your vault: ${whole(bank)}`} value={text} onChange={setText} quick={quickAmounts(bank, 100)} />
          <div className="space-y-4">
            <Facts rows={[
              { label: "You lock", value: whole(amount) },
              { label: `Interest over ${term.days} days`, value: `+${whole(interest)}` },
              { label: "You end up with", value: whole(amount + interest) },
            ]} />
            <ActionButton variant="primary" block onClick={() => desk.ask("buy_bond", amount, { bondDays: days })} disabled={reason !== null} loading={desk.busy === "buy_bond"} loadingLabel="One moment">
              Lock {whole(amount)} for {term.days} days
            </ActionButton>
            <SheetNote error={desk.error} reason={reason ?? "Leaving early costs 15% of what you lock."} />
          </div>
        </div>
      </div>
    </Paper>
  );
}

function Certificate({ desk, now }: BondTabProps) {
  const { bondAmount, bondRate, bondDays, bondMaturesAt } = desk.accounts;
  const position = bondPosition(desk.accounts);
  const maturesAt = bondMaturesAt ? new Date(bondMaturesAt) : null;
  const bond = position && maturesAt ? standing(position, maturesAt, new Date(now)) : null;
  const exit = earlyExit(bondAmount);

  function leaveEarly() {
    const question = `Close your bond early?\n\nYou get ${whole(exit.payout)} credits back.\nThe bank keeps ${whole(exit.penalty)} (15%).\nYou lose any interest you have not claimed.`;
    if (confirm(question)) void desk.ask("early_withdraw_bond");
  }

  return (
    <Paper form="Form 53" subject="Bond">
      <div className="flex items-start justify-between gap-4 pb-4">
        <div>
          <p className="text-[28px] font-semibold leading-tight tabular-nums">{whole(bondAmount)}</p>
          <p className="mt-1 text-[14px]">locked for {bondDays} days at {bondRate}%</p>
        </div>
        {bond?.isReady ? <Stamp isGood>Ready</Stamp> : null}
      </div>
      <Facts rows={[
        ...(maturesAt ? [{ label: bond?.isReady ? "Finished" : "Finishes", value: formatGameDate(maturesAt) }] : []),
        { label: "Interest in total", value: `+${whole(termYield(bondAmount, bondRate))}` },
        ...(bond ? [bond.isReady ? { label: "Waiting for you", value: whole(bond.payout) } : { label: "Interest to claim now", value: whole(bond.claim) }] : []),
      ]} />
      <div className="mt-3 space-y-3">
        {!bond || bond.isReady ? (
          <ActionButton variant="primary" block onClick={() => desk.ask("collect_bond")} loading={desk.busy === "collect_bond"} loadingLabel="One moment">
            Collect {whole(bond?.payout ?? bondAmount)}
          </ActionButton>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <ActionButton variant="primary" className="sm:flex-1" onClick={() => desk.ask("claim_yield")} disabled={bond.claim < 1 || desk.isHeld("claim_yield")} loading={desk.busy === "claim_yield"} loadingLabel="One moment">
              Claim {whole(bond.claim)} interest
            </ActionButton>
            <ActionButton onClick={leaveEarly} disabled={desk.isHeld("early_withdraw_bond")} loading={desk.busy === "early_withdraw_bond"} loadingLabel="One moment">Close it early</ActionButton>
          </div>
        )}
        <SheetNote
          error={desk.error}
          reason={bond && !bond.isReady && bond.claim < 1 && bond.nextPayAt ? `Interest is added once a day. Next time: ${formatGameDateTime(bond.nextPayAt)}, Hong Kong time.` : bond && !bond.isReady ? daysLeft(bondDays, bond.daysDone) : null}
        />
      </div>
    </Paper>
  );
}
