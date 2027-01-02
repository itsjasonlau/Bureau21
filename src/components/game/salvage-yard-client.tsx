"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { count, postErrand } from "@/components/game/errand/post";
import { Receipt, resultId, type ReceiptData } from "@/components/game/errand/receipt";
import { waitText, type MotivationSeed } from "@/components/game/errand/regen";
import { useArrival } from "@/components/game/errand/use-arrival";
import { useMotivation } from "@/components/game/errand/use-motivation";
import { ItemPicture } from "@/components/game/gear/item-picture";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { INVENTORY_CAP } from "@/lib/constants";
import { hktDayStart } from "@/lib/hkt";
import { itemBonusText } from "@/lib/item-bonus";
import type { SalvageItem, SalvageOffer } from "@/lib/salvage-offer";

const DAY_MS = 86_400_000;
const TIER_NAMES: Record<SalvageItem["tier"], string> = { 1: "Common", 2: "Rare", 3: "Legendary" };

interface Props {
  motivation: MotivationSeed;
  credits: number;
  /** Items the pilot holds, out of the most they can. */
  held: number;
  offer: SalvageOffer;
  /** Armory price by item name, shown so players can compare. */
  armoryPrices: Record<string, number>;
  serverNow: number;
}

interface Taken { credits: number; motivationLeft: number }

export function SalvageYardClient({ motivation: firstMotivation, credits: firstCredits, held: firstHeld, offer, armoryPrices, serverNow }: Props) {
  const router = useRouter();
  const motivation = useMotivation(firstMotivation, serverNow);
  const [credits, setCredits] = useState(firstCredits);
  const [held, setHeld] = useState(firstHeld);
  const [pendingName, setPendingName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const noticeRef = useArrival(receipt);

  const newItemsIn = hktDayStart(new Date(motivation.now)).getTime() + DAY_MS - motivation.now;

  function shortage({ price }: SalvageItem): string | null {
    if (held >= INVENTORY_CAP) return `You hold ${INVENTORY_CAP} items, the most you can. Sell one first.`;
    if (credits < price.credits) return `You need ${count(price.credits - credits)} more credits.`;
    return motivation.shortage(price.motivation);
  }

  async function take(item: SalvageItem) {
    setPendingName(item.name);
    setReceipt(null);
    setError(null);
    const reply = await postErrand<Taken>("/api/game/salvage-yard", { itemName: item.name, day: offer.day });
    setPendingName(null);
    if (!reply.ok) {
      setError(reply.error);
      if (reply.status === 409) router.refresh();
      return;
    }
    motivation.settle(reply.data.motivationLeft);
    setCredits(reply.data.credits);
    setHeld((current) => current + 1);
    setReceipt({
      id: resultId(),
      title: item.name,
      note: "It is in your locker. Put it on to use it.",
      stamp: "Yours",
      isGood: true,
      lines: [{ label: "Paid", value: `${count(item.price.credits)} credits, ${item.price.motivation} motivation` }],
    });
  }

  return (
    <div className="space-y-4">
      <div ref={noticeRef} role="status" tabIndex={-1} className="scroll-mt-20 outline-none">
        {receipt ? (
          <Paper form="Form 36" subject="Salvage release">
            <Receipt {...receipt} />
            <Link href="/inventory" className={actionButtonClass({ variant: "primary", className: "mt-4" })}>Put it on in the Gear Room</Link>
          </Paper>
        ) : null}
      </div>
      {error ? <p role="alert" className="text-[14px] font-semibold text-danger">{error}</p> : null}

      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <p className="text-[14px] text-ink-muted">
          You have <span className="whitespace-nowrap text-[18px] font-semibold tabular-nums text-ink">{count(credits)} credits</span> and <span className="whitespace-nowrap text-[18px] font-semibold tabular-nums text-ink">{motivation.have} motivation</span>
        </p>
        <p className="text-[14px] text-ink-muted">New items in {waitText(newItemsIn)}</p>
      </div>

      <Panel padding="none">
        <ul className="divide-y divide-edge">
          {offer.items.map((item) => (
            <WreckRow
              key={item.name}
              item={item}
              armoryPrice={armoryPrices[item.name]}
              blocked={shortage(item)}
              isPending={pendingName === item.name}
              isOtherPending={pendingName !== null && pendingName !== item.name}
              onTake={() => void take(item)}
            />
          ))}
        </ul>
      </Panel>
      {held >= INVENTORY_CAP ? <Link href="/primaris/pawn-shop" className={actionButtonClass()}>Sell gear at the Pawn Shop</Link> : null}
    </div>
  );
}

interface WreckRowProps { item: SalvageItem; armoryPrice: number; blocked: string | null; isPending: boolean; isOtherPending: boolean; onTake: () => void }

function WreckRow({ item, armoryPrice, blocked, isPending, isOtherPending, onTake }: WreckRowProps) {
  return (
    <li className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 p-4 sm:grid-cols-[112px_minmax(0,1fr)_15rem] sm:gap-x-6">
      <ItemPicture name={item.name} type={item.type} tier={item.tier} />
      <div className="min-w-0">
        <h2 className="text-[18px] font-semibold text-ink [overflow-wrap:anywhere]">{item.name}</h2>
        <p className="text-[14px] text-ink-muted">{TIER_NAMES[item.tier]} {item.type}</p>
        <p className="mt-2 text-[15px] text-ink">{itemBonusText(item.bonusType, item.bonusAmt)}</p>
      </div>
      <div className="col-span-2 sm:col-span-1">
        <p className="text-[18px] font-semibold tabular-nums text-ink">{count(item.price.credits)} credits, {item.price.motivation} motivation</p>
        <p className="text-[14px] tabular-nums text-ink-muted">{count(armoryPrice)} credits at the Armory</p>
        <ActionButton className="mt-3" variant="primary" block onClick={onTake} disabled={blocked !== null || isOtherPending} loading={isPending} loadingLabel="Taking" aria-label={`Take ${item.name}`}>
          Take it
        </ActionButton>
        {blocked && !isPending ? <p className="mt-2 text-[14px] text-ink-muted">{blocked}</p> : null}
      </div>
    </li>
  );
}
