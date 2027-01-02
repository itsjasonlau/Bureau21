"use client";

import { CROPS, QUALITY_TIERS } from "@/lib/hydroponics/config";
import { getInventoryCap, getSellPrice, inventoryKey, inventoryTotal } from "@/lib/hydroponics/engine";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import type { GardenView } from "@/lib/garden/predict";
import { CropPicture } from "./crop-picture";
import { Act, Pips, Sheet, money } from "./sheet";

interface MarketSheetProps {
  view: GardenView;
  pictures: Readonly<Record<string, string>>;
  act: (action: HydroponicsAction) => void;
  onClose: () => void;
}

const LINE_W = 72;
const LINE_H = 22;

function priceWord(price: number, usual: number): string {
  const ratio = price / usual;
  if (ratio > 1.06) return "above usual";
  return ratio < 0.94 ? "below usual" : "about usual";
}

function PriceLine({ points, usual }: { points: readonly number[]; usual: number }) {
  if (points.length < 2) return null;
  const all = [...points, usual];
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const y = (p: number) => LINE_H - 2 - ((p - low) / (high - low || 1)) * (LINE_H - 4);
  const path = points.map((p, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * LINE_W).toFixed(1)} ${y(p).toFixed(1)}`).join("");
  return (
    <svg width={LINE_W} height={LINE_H} aria-hidden="true" className="shrink-0">
      <path d={`M0 ${y(usual)}H${LINE_W}`} stroke="#d5c7a4" strokeWidth="1.5" strokeDasharray="3 3" />
      <path d={path} fill="none" stroke="#1e6b52" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function MarketSheet({ view, pictures, act, onClose }: MarketSheetProps) {
  const { state } = view;
  const stored = inventoryTotal(state.inventory);
  const held = CROPS.map((crop) => ({
    crop,
    stacks: QUALITY_TIERS.map((q) => ({ q, amount: state.inventory[inventoryKey(crop.id, q.tier)] ?? 0 })).filter((s) => s.amount > 0),
  })).filter((c) => c.stacks.length > 0);

  return (
    <Sheet title="Market shuttle" note={`In your store: ${money(stored)} of ${money(getInventoryCap(state.techUnlocked))}`} onClose={onClose}>
      {held.length === 0 && <p className="rounded-2xl bg-[#f4e9cf] p-4 text-sm">Your store is empty. Pick something ripe and bring it here.</p>}
      <ul className="space-y-3">
        {held.map(({ crop, stacks }) => {
          const price = state.marketPrices[crop.id] ?? crop.basePrice;
          return (
            <li key={crop.name} className="rounded-2xl bg-[#f4e9cf] p-3">
              <div className="flex items-center gap-2">
                <CropPicture cropId={crop.id} pictures={pictures} size={48} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold leading-tight">{crop.name}</h3>
                  <p className="text-xs text-[#4b665b]">Price is {priceWord(price, crop.basePrice)}</p>
                </div>
                <PriceLine points={state.marketHistory[crop.id] ?? []} usual={crop.basePrice} />
              </div>
              <ul className="mt-2 space-y-2">
                {stacks.map(({ q, amount }) => {
                  const each = getSellPrice(crop.id, q.tier, state.marketPrices, state.activeEvents);
                  return (
                    <li key={q.tier} className="flex items-center gap-2">
                      <div className="min-w-0 flex-1 text-sm">
                        <span className="font-semibold">{money(amount)} {q.name}</span>
                        <span className="ml-2 align-middle"><Pips value={q.tier} of={QUALITY_TIERS.length} label={`Quality ${q.tier} of ${QUALITY_TIERS.length}`} /></span>
                        <span className="block text-xs text-[#4b665b]">{money(each)} each</span>
                      </div>
                      <Act label={`Sell all ${amount} ${q.name} ${crop.name} for ${money(each * amount)} credits`} onClick={() => act({ action: "sell", cropId: crop.id, tier: q.tier, amount })}>
                        Sell for {money(each * amount)}
                      </Act>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-[#4b665b]">Prices drift every 15 minutes and always pull back towards their usual level. Stored harvests never spoil.</p>
    </Sheet>
  );
}
