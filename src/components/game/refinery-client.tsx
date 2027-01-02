"use client";

import { useState } from "react";
import Link from "next/link";
import { AmountField } from "@/components/game/errand/amount-field";
import { SheetNotes } from "@/components/game/errand/errand-sheet";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { Receipt, resultId, type ReceiptData } from "@/components/game/errand/receipt";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { CREDITS_PER_ORE } from "@/lib/balance";
import { refineryCredits } from "@/lib/course-effects";

interface Sale { oreUsed: number; creditsGained: number; oreLeft: number; credits: number }

/** `smelting` is the pilot's points in Ore Smelting, which raise the price. */
interface Props { credits: number; ore: number; smelting: number }

/** The most the refinery takes in one sale. */
const SALE_MAX = 9999;
const FIRST_AMOUNT = 10;

const toReceipt = ({ oreUsed, creditsGained, oreLeft, credits }: Sale): ReceiptData => ({
  id: resultId(),
  title: `${count(oreUsed)} ore sold`,
  stamp: "Paid",
  isGood: true,
  lines: [{ label: "Credits", value: plus(creditsGained) }, { label: "Your credits", value: count(credits) }, { label: "Ore left", value: count(oreLeft) }],
});

export function RefineryClient({ credits: firstCredits, ore: firstOre, smelting }: Props) {
  const [credits, setCredits] = useState(firstCredits);
  const [ore, setOre] = useState(firstOre);
  const [wanted, setWanted] = useState(FIRST_AMOUNT);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const most = Math.min(ore, SALE_MAX);
  const amount = Math.min(wanted, most);
  const quick = [{ label: "Half", value: Math.floor(most / 2) }, { label: ore > SALE_MAX ? "Most" : "All", value: most }].filter(({ value }) => value > 0);

  async function sell() {
    setIsBusy(true);
    setError(null);
    setReceipt(null);
    const reply = await postErrand<Sale>("/api/game/refinery", { amount });
    setIsBusy(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    setReceipt(toReceipt(reply.data));
    setOre(reply.data.oreLeft);
    setCredits(reply.data.credits);
  }

  return (
    <div className="space-y-4">
      <Paper form="Form 23" subject="Ore sale">
        <div role="status">{receipt ? <div className="mb-5"><Receipt {...receipt} /></div> : null}</div>
        {ore < 1 ? <NoOre hasSold={receipt !== null} /> : (
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="ore-amount" className="text-[16px] font-semibold">{receipt ? "Sell more ore" : "How much ore?"}</label>
              <div className="mt-2 flex gap-2">
                <AmountField id="ore-amount" value={amount} min={1} max={most} onChange={setWanted} className="w-28 border-[rgb(var(--t-paper-faint))] bg-transparent" />
                {quick.map(({ label, value }) => (
                  <ActionButton key={label} className="!min-h-[48px]" onClick={() => setWanted(value)} aria-label={`${label}, ${count(value)} ore`}>{label}</ActionButton>
                ))}
              </div>
              <p className="mt-2 text-[14px] tabular-nums">You have {count(ore)}.{ore > SALE_MAX ? ` One sale takes up to ${count(SALE_MAX)}.` : ""}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[14px] text-[rgb(var(--t-paper-faint))]">You get</p>
              <p className="text-[24px] font-semibold tabular-nums">{count(refineryCredits(amount, CREDITS_PER_ORE, smelting))} credits</p>
              <p className="text-[14px] tabular-nums">On top of the {count(credits)} you have.</p>
            </div>
            <ActionButton variant="primary" className="sm:min-w-[13rem] sm:justify-self-start" onClick={sell} loading={isBusy} loadingLabel="Selling">Sell {count(amount)} ore</ActionButton>
          </div>
        )}
        <SheetNotes blocked={null} error={error} />
      </Paper>
      <Panel className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold text-ink">Building warships?</h2>
          <p className="mt-1 text-[14px] text-ink-muted">Keep some ore. The Smelter turns it into alloy, and ships are built from alloy.</p>
        </div>
        <Link href="/station/shipyard#smelter" className={actionButtonClass()}>Go to the Smelter</Link>
      </Panel>
    </div>
  );
}

function NoOre({ hasSold }: { hasSold: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-[20px] font-semibold">{hasSold ? "That was all of it" : "You have no ore to sell"}</h2>
        <p className="mt-1 text-[14px]">You dig it up at the Mining Rig.</p>
      </div>
      <Link href="/primaris/mining-rig" className={actionButtonClass({ variant: "primary" })}>Go to the Mining Rig</Link>
    </div>
  );
}
