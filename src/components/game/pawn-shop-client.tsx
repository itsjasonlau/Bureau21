"use client";

import { useState } from "react";
import Link from "next/link";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { Receipt, resultId, type ReceiptData } from "@/components/game/errand/receipt";
import { useArrival } from "@/components/game/errand/use-arrival";
import { ItemPicture } from "@/components/game/gear/item-picture";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { itemBonusText } from "@/lib/item-bonus";

interface PawnItem {
  id: string;
  name: string;
  type: string;
  tier: number;
  tierLabel: string;
  bonusType: string;
  bonusAmt: number;
  /** Credits offered, or null when the shop will not buy it. */
  pawnValue: number | null;
}

interface Sale { sold: string; creditsGained: number; credits: number }

interface Props { credits: number; items: PawnItem[] }

export function PawnShopClient({ credits: firstCredits, items: firstItems }: Props) {
  const [credits, setCredits] = useState(firstCredits);
  const [items, setItems] = useState(firstItems);
  /** The item whose sale is being confirmed. */
  const [askedId, setAskedId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const receiptRef = useArrival(receipt);

  function ask(id: string | null) {
    setAskedId(id);
    setError(null);
  }

  async function sell(item: PawnItem) {
    setIsBusy(true);
    setError(null);
    const reply = await postErrand<Sale>("/api/game/pawn-shop", { itemId: item.id });
    setIsBusy(false);
    if (!reply.ok) {
      setError({ id: item.id, text: reply.error });
      return;
    }
    const { sold, creditsGained, credits: total } = reply.data;
    setItems((current) => current.filter(({ id }) => id !== item.id));
    setCredits(total);
    setAskedId(null);
    setReceipt({ id: resultId(), title: sold, stamp: "Sold", isGood: true, lines: [{ label: "Credits", value: plus(creditsGained) }, { label: "Your credits", value: count(total) }] });
  }

  const wanted = items.filter((item) => item.pawnValue !== null);
  const refused = items.filter((item) => item.pawnValue === null);

  return (
    <div className="space-y-4">
      <div ref={receiptRef} role="status" tabIndex={-1} className="scroll-mt-20 outline-none">
        {receipt ? (
          <Paper form="Form 66" subject="Bill of sale">
            <Receipt {...receipt} />
            <Link href="/station/armory" className={actionButtonClass({ className: "mt-4" })}>Buy new gear at the Armory</Link>
          </Paper>
        ) : null}
      </div>

      {wanted.length > 0 ? (
        <Panel padding="none">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 p-4">
            <h2 className="text-[18px] font-semibold text-ink">What the shop will buy</h2>
            <p className="text-[14px] text-ink-muted">You have <span className="font-semibold tabular-nums text-ink">{count(credits)} credits</span></p>
          </div>
          <ul className="divide-y divide-edge border-t border-edge">
            {wanted.map((item) => (
              <PawnRow
                key={item.id}
                item={item}
                isAsked={askedId === item.id}
                isBusy={isBusy}
                error={error?.id === item.id ? error.text : null}
                onAsk={ask}
                onSell={() => void sell(item)}
              />
            ))}
          </ul>
        </Panel>
      ) : (
        <Panel className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold text-ink">Nothing to sell</h2>
            <p className="mt-1 text-[14px] text-ink-muted">Gear you are wearing cannot be sold. Take it off in the Gear Room first.</p>
          </div>
          <Link href="/inventory" className={actionButtonClass({ variant: "primary" })}>Open the Gear Room</Link>
        </Panel>
      )}

      {refused.length > 0 ? (
        <p className="text-[14px] text-ink-muted">
          <span className="font-semibold text-ink">The shop will not buy:</span> {refused.map(({ name }) => name).join(", ")}.
        </p>
      ) : null}
    </div>
  );
}

interface PawnRowProps { item: PawnItem; isAsked: boolean; isBusy: boolean; error: string | null; onAsk: (id: string | null) => void; onSell: () => void }

function PawnRow({ item, isAsked, isBusy, error, onAsk, onSell }: PawnRowProps) {
  const price = `${count(item.pawnValue ?? 0)} credits`;
  return (
    <li className="p-4">
      <div className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 sm:grid-cols-[56px_minmax(0,1fr)_auto]">
        <ItemPicture name={item.name} type={item.type} tier={item.tier} size={56} />
        <div className="min-w-0">
          <h3 className="text-[16px] font-semibold text-ink [overflow-wrap:anywhere]">{item.name}</h3>
          <p className="text-[14px] text-ink-muted">{item.tierLabel} {item.type}. {itemBonusText(item.bonusType, item.bonusAmt)}</p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          {isAsked ? (
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <ActionButton onClick={() => onAsk(null)} disabled={isBusy}>Keep it</ActionButton>
              <ActionButton variant="danger" autoFocus onClick={onSell} loading={isBusy} loadingLabel="Selling" aria-label={`Yes, sell ${item.name} for ${price}`}>Yes, sell it</ActionButton>
            </div>
          ) : (
            <ActionButton className="w-full tabular-nums sm:w-52" onClick={() => onAsk(item.id)} disabled={isBusy} aria-label={`Sell ${item.name} for ${price}`}>Sell for {price}</ActionButton>
          )}
        </div>
      </div>
      {isAsked ? <p className="mt-3 text-[14px] text-ink-muted sm:text-right">You get {price}. You cannot undo this.</p> : null}
      {error ? <p role="alert" className="mt-3 text-[14px] text-danger sm:text-right">{error}</p> : null}
    </li>
  );
}
