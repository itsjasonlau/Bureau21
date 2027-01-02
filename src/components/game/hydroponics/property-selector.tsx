"use client";

import { countOf, whole } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { CROPS, PROPERTIES, type PropertyDef } from "@/lib/hydroponics/config";
import type { OwnedProperty } from "@/lib/hydroponics/types";
import { FarmRow } from "./farm-parts";
import { LIGHT_TEXT, placeBonus } from "./farm-text";

interface Props {
  owned: readonly OwnedProperty[];
  selectedId: string;
  credits: number;
  isBusy: (key: string) => boolean;
  onSelect: (id: string) => void;
  onBuy: (id: string) => void;
}

const about = (place: PropertyDef) => [LIGHT_TEXT[place.type], placeBonus(place)].filter(Boolean).join(" ");

/** Places come one at a time, in order. */
export function PropertySelector({ owned, selectedId, credits, isBusy, onSelect, onBuy }: Props) {
  const ownedIds = new Set(owned.map((p) => p.id));
  const mine = PROPERTIES.filter((p) => ownedIds.has(p.id));
  const topTier = mine.reduce((top, p) => Math.max(top, p.tier), 0);
  const forSale = PROPERTIES.filter((p) => !ownedIds.has(p.id) && p.unlockTier <= topTier);
  const later = PROPERTIES.filter((p) => !ownedIds.has(p.id) && p.unlockTier > topTier);

  return (
    <>
      <h2 className="text-[18px] font-semibold text-ink">{forSale.length > 0 ? "Next place to buy" : "You own every place"}</h2>
      <ul className="divide-y divide-edge">
        {forSale.map((place) => {
          const canPay = credits >= place.cost;
          const seeds = CROPS.filter((crop) => crop.unlockTier === place.tier).map((crop) => crop.name);
          return (
            <FarmRow key={place.id} title={place.name} detail={`${countOf(place.plotCount, "plot")}${seeds.length > 0 ? ` and ${seeds.join(", ")} seeds` : ""}`} action={
              <ActionButton block onClick={() => onBuy(place.id)} disabled={!canPay} loading={isBusy(`place:${place.id}`)} loadingLabel="Buying" aria-label={canPay ? `Buy ${place.name} for ${whole(place.cost)} credits` : `${place.name} needs ${whole(place.cost)} credits`}>
                {canPay ? `Buy for ${whole(place.cost)}` : `Needs ${whole(place.cost)} credits`}
              </ActionButton>
            }>{about(place)}</FarmRow>
          );
        })}
      </ul>

      <h2 className="mt-6 border-t border-edge pt-4 text-[18px] font-semibold text-ink">Your places</h2>
      <ul className="divide-y divide-edge">
        {mine.map((place) => (
          <FarmRow key={place.id} title={place.name} detail={countOf(place.plotCount, "plot")} action={place.id === selectedId
            ? <p className="text-[16px] text-ink-muted">Shown above</p>
            : <ActionButton block onClick={() => onSelect(place.id)} aria-label={`Show the plots in ${place.name}`}>Show its plots</ActionButton>
          }>{about(place)}</FarmRow>
        ))}
      </ul>

      {later.length > 0 ? (
        <details className="mt-4 border-t border-edge pt-2">
          <summary className="min-h-[44px] cursor-pointer py-2.5 text-[16px] font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">See {countOf(later.length, "later place")}</summary>
          <ul className="divide-y divide-edge">
            {later.map((place) => (
              <li key={place.id} className="flex items-baseline justify-between gap-4 py-3 text-[16px]">
                <span className="text-ink">{place.name}<span className="block text-[14px] text-ink-muted">{countOf(place.plotCount, "plot")}</span></span>
                <span className="shrink-0 tabular-nums text-ink-muted">{whole(place.cost)} credits</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
