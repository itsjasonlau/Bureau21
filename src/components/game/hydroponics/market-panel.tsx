"use client";

import { useId, useState } from "react";
import { amountOf, cleanAmount, countOf, whole } from "@/components/game/sheet/amount";
import { ResultSheet } from "@/components/game/sheet/sheet-parts";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { topTier } from "@/lib/garden/predict";
import { CROPS, QUALITY_TIERS, type CropDef } from "@/lib/hydroponics/config";
import { cropDisplayName } from "@/lib/hydroponics/display";
import { getInventoryCap, getSellPrice, inventoryKey, inventoryTotal } from "@/lib/hydroponics/engine";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { CropArt } from "./crop-art";
import { Outcome } from "./farm-parts";
import { gradeName } from "./farm-text";

export interface Sale { cropId: string; tier: number; amount: number; total: number }

interface Props {
  state: HydroponicsGameState;
  credits: number;
  /** The last sale, until the pilot puts the receipt away. */
  sale?: Sale | null;
  error?: string | null;
  isSelling?: boolean;
  onSell: (cropId: string, tier: number, amount: number) => void;
  onClose: () => void;
}

export function MarketPanel({ state, credits, sale, error, isSelling = false, onSell, onClose }: Props) {
  const stored = inventoryTotal(state.inventory);
  const stacks = CROPS.flatMap((crop) => QUALITY_TIERS.map(({ tier }) => ({ crop, tier, have: state.inventory[inventoryKey(crop.id, tier)] ?? 0 }))).filter(({ have }) => have > 0);

  return (
    <div className="space-y-4">
      {sale ? (
        <ResultSheet
          form="Form 65"
          subject="Sale receipt"
          title={`You sold ${whole(sale.amount)} ${gradeName(sale.tier)} ${cropDisplayName(sale.cropId)}`}
          stamp="Paid"
          rows={[{ label: "You got, in credits", value: whole(sale.total) }, { label: "Price each", value: whole(sale.total / sale.amount) }, { label: "You carry", value: whole(credits) }]}
        >
          <ActionButton variant="primary" onClick={onClose}>{stacks.length > 0 ? "Sell more" : "Back to your farm"}</ActionButton>
        </ResultSheet>
      ) : null}
      <Panel aria-labelledby="farm-sell-title">
        <h2 id="farm-sell-title" tabIndex={-1} className="text-[20px] font-semibold text-ink outline-none">Your store</h2>
        <p className="mt-1 text-[14px] text-ink-muted">{whole(stored)} of {whole(getInventoryCap(state.techUnlocked))} spaces used. Nothing here goes bad.</p>
        <Outcome error={error} />
        {stacks.length === 0
          ? <p className="mt-4 text-[16px] text-ink-muted">Nothing to sell yet. Harvest a plot first.</p>
          : (
            <ul className="mt-2 divide-y divide-edge">
              {stacks.map(({ crop, tier, have }) => (
                // A new count starts the box at "all of them" again.
                <Stack key={`${crop.name}-${tier}-${have}`} crop={crop} tier={tier} have={have} price={getSellPrice(crop.id, tier, state.marketPrices, state.activeEvents)} isSelling={isSelling} onSell={onSell} />
              ))}
            </ul>
          )}
        <Prices state={state} />
      </Panel>
    </div>
  );
}

interface StackProps { crop: CropDef; tier: number; have: number; price: number; isSelling: boolean; onSell: Props["onSell"] }

function Stack({ crop, tier, have, price, isSelling, onSell }: StackProps) {
  const id = useId();
  const [text, setText] = useState(String(have));
  const amount = amountOf(text);
  const isTooMany = amount > have;
  const name = `${gradeName(tier)} ${crop.name}`;
  return (
    <li className="py-4">
      <div className="flex items-center gap-3">
        <CropArt cropId={crop.id} size={48} />
        <div className="min-w-0">
          <h3 className="text-[16px] font-semibold text-ink">{crop.name}</h3>
          <p className="text-[14px] text-ink-muted">{whole(have)} {gradeName(tier)}, {countOf(price, "credit")} each</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <label htmlFor={id} className="sr-only">How many {name} to sell</label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(cleanAmount(event.target.value))}
          className="min-h-[44px] w-24 shrink-0 rounded-control border border-edge-strong bg-surface-sunken px-3 text-center text-[18px] font-semibold tabular-nums text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />
        <ActionButton className="flex-1" onClick={() => onSell(crop.id, tier, amount)} disabled={amount < 1 || isTooMany} loading={isSelling} loadingLabel="Selling" aria-label={isTooMany ? `You only have ${have} ${name}` : `Sell ${amount} ${name} for ${price * amount} credits`}>
          {amount < 1 ? "Type how many" : isTooMany ? `You have ${whole(have)}` : `Sell for ${whole(price * amount)}`}
        </ActionButton>
      </div>
    </li>
  );
}

/** Today's price of everything the pilot can grow, next to what it usually is. */
function Prices({ state }: { state: HydroponicsGameState }) {
  const tier = topTier(state);
  return (
    <details className="mt-2 border-t border-edge pt-2">
      <summary className="min-h-[44px] cursor-pointer py-2.5 text-[16px] font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">Prices now</summary>
      <table className="w-full text-[14px] tabular-nums text-ink">
        <thead><tr className="text-left text-ink-muted"><th className="py-2 font-normal">Standard grade</th><th className="py-2 text-right font-normal">Now</th><th className="py-2 text-right font-normal">Usual</th></tr></thead>
        <tbody>
          {CROPS.filter((crop) => crop.unlockTier <= tier).map((crop) => (
            <tr key={crop.name} className="border-t border-edge">
              <th scope="row" className="py-3 text-left font-semibold">{crop.name}</th>
              <td className="py-3 text-right">{whole(Math.round(state.marketPrices[crop.id] ?? crop.basePrice))}</td>
              <td className="py-3 text-right text-ink-muted">{whole(crop.basePrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[14px] text-ink-muted">Prices move every 15 minutes. Open this page again to see the new ones.</p>
    </details>
  );
}
