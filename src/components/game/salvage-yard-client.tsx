"use client";

import { itemBonusText } from "@/lib/item-bonus";
import type { SalvageItem, SalvageOffer } from "@/lib/salvage-offer";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";

const TIER_LABEL: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };
const TIER_COLOR: Record<number, string> = { 1: "text-slate-300", 2: "text-purple-300", 3: "text-amber-300" };

interface Props {
  motivation: number;
  credits: number;
  offer: SalvageOffer;
  /** Armory price by item name, shown so players can compare. */
  armoryPrices: Record<string, number>;
}

export function SalvageYardClient({ motivation: initMot, credits: initCredits, offer, armoryPrices }: Props) {
  const router = useRouter();
  const [motivation, setMotivation] = useState(initMot);
  const [credits, setCredits] = useState(initCredits);
  const [pendingName, setPendingName] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function take(item: SalvageItem) {
    setPendingName(item.name);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/game/salvage-yard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemName: item.name, day: offer.day }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not take this item. Try again.");
        if (res.status === 409) router.refresh();
        return;
      }
      setMessage(data.message);
      setMotivation(data.motivationLeft);
      setCredits(data.credits);
    } catch {
      setError("Connection error. Check your inventory before trying again.");
    } finally {
      setPendingName(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-slate-800 bg-[#0a0d11] p-4">
        <p className="text-[13px] text-slate-300">
          Three items have been pulled from the wrecks today. Pick one, pay its price and it is yours. New items come at midnight Hong Kong time.
        </p>
        <div className="mt-3 flex gap-6 text-[12px]">
          <div><span className="text-slate-400">Credits: </span><span className="font-bold text-amber-300">{credits.toLocaleString("en-US")}</span></div>
          <div><span className="text-slate-400">Motivation: </span><span className="font-bold text-amber-300">{motivation}</span></div>
        </div>
      </div>

      <p role="status" className={message ? "rounded-md border border-emerald-800 bg-emerald-950/20 p-3 text-[13px] text-emerald-300" : "sr-only"}>{message}</p>
      {error && <p role="alert" className="rounded-md border border-red-900 bg-red-950/20 p-3 text-[13px] text-red-300">{error}</p>}

      <ul className="grid gap-3 sm:grid-cols-3">
        {offer.items.map((item) => (
          <li key={item.name} className="flex flex-col rounded-md border border-slate-800 bg-[#0a0d11] p-4">
            <h2 className={`text-[14px] font-bold ${TIER_COLOR[item.tier]}`}>{item.name}</h2>
            <p className="mt-0.5 text-[12px] text-slate-400">{TIER_LABEL[item.tier]} {item.type}</p>
            <p className="mt-2 text-[13px] text-slate-200">{itemBonusText(item.bonusType, item.bonusAmt)}</p>
            <p className="mt-3 text-[13px] font-semibold text-amber-300">
              {item.price.credits.toLocaleString("en-US")} credits and {item.price.motivation} motivation
            </p>
            <p className="mb-3 mt-1 text-[12px] text-slate-400">The Armory sells it for {armoryPrices[item.name].toLocaleString("en-US")} credits.</p>
            <ActionButton
              className="mt-auto"
              variant="primary"
              size="sm"
              block
              onClick={() => take(item)}
              disabled={pendingName !== null || credits < item.price.credits || motivation < item.price.motivation}
              loading={pendingName === item.name}
              loadingLabel="Taking"
              aria-label={`Take ${item.name}`}
            >
              Take
            </ActionButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
