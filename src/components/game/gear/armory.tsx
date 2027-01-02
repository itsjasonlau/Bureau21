"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { itemBonusText } from "@/lib/item-bonus";
import { fightNumbers, tryOn, type FightBase, type GearItem } from "@/lib/wardrobe/try-on";
import { FittingRoom, GearTile, ItemDetail, Shelf, ShelfFilter } from "./fitting-room";
import { gearRequest } from "./gear-request";

export type Counter = "weapons" | "armor" | "gadgets";

/** One thing for sale. Its id is its name until it is bought. */
export interface Offer extends GearItem {
  counter: Counter;
  /** Heading it stands under. */
  group: string;
  price: number;
  level: number;
  notes: string;
}

const COUNTERS: readonly { id: Counter; label: string }[] = [
  { id: "weapons", label: "Weapons" }, { id: "armor", label: "Armor" }, { id: "gadgets", label: "Station gear" },
];

interface ArmoryProps {
  offers: Offer[];
  owned: GearItem[];
  slotMax: number;
  credits: number;
  pilot: FightBase & { slug: string; level: number };
  /** The God Card and the Ring Of Power open every level. */
  isUnrestricted: boolean;
}

const priceText = (price: number) => (price === 0 ? "Free" : `${price.toLocaleString("en-US")} credits`);

/** Everything for sale, tried on before it is paid for. */
export function Armory({ offers, owned: firstOwned, slotMax, credits: firstCredits, pilot, isUnrestricted }: ArmoryProps) {
  const [owned, setOwned] = useState(firstOwned);
  const [credits, setCredits] = useState(firstCredits);
  const [counter, setCounter] = useState<Counter>("armor");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [boughtId, setBoughtId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const offer = offers.find((o) => o.id === selectedId) ?? null;
  const worn = owned.find((i) => i.id === selectedId) ?? null;
  const shown = offer ? tryOn(owned, offer) : owned;
  const isLocked = (o: Offer) => !isUnrestricted && pilot.level < o.level;

  function select(id: string) {
    if (isBusy) return;
    setSelectedId(id === selectedId ? null : id);
    setBoughtId(null);
    setMessage(null);
  }

  async function buy(item: Offer) {
    setIsBusy(true);
    setMessage(null);
    const url = item.counter === "gadgets" ? "/api/game/armory" : "/api/game/equipment";
    const reply = await gearRequest<{ itemId: string }>(url, "POST", { itemName: item.name });
    setIsBusy(false);
    if (!reply.ok) return setMessage({ text: reply.error, isError: true });
    const { name, type, tier, bonusType, bonusAmt } = item;
    setOwned((current) => [...current, { id: reply.data.itemId, name, type, tier, bonusType, bonusAmt, equipped: false }]);
    setCredits((current) => current - item.price);
    setBoughtId(reply.data.itemId);
    setMessage({ text: `${name} is in your Gear Room.`, isError: false });
  }

  async function wear(id: string) {
    const item = owned.find((i) => i.id === id);
    if (!item) return;
    setIsBusy(true);
    const reply = await gearRequest("/api/game/inventory/equip", "POST", { itemId: id, equip: true });
    setIsBusy(false);
    if (!reply.ok) return setMessage({ text: reply.error, isError: true });
    setOwned((current) => tryOn(current, item));
    setSelectedId(null);
    setBoughtId(null);
    setMessage({ text: `You are wearing ${item.name}.`, isError: false });
  }

  function refusal(item: Offer): string | null {
    if (isLocked(item)) return `Opens at level ${item.level}`;
    if (owned.length >= slotMax) return "Your Gear Room is full";
    return credits < item.price ? `You need ${(item.price - credits).toLocaleString("en-US")} more credits` : null;
  }

  function actions(item: Offer) {
    if (boughtId) return <ActionButton size="sm" variant="primary" loading={isBusy} onClick={() => void wear(boughtId)}>Wear it now</ActionButton>;
    const reason = refusal(item);
    return (
      <ActionButton size="sm" variant="primary" disabled={reason !== null} loading={isBusy} onClick={() => void buy(item)}>
        {reason ?? (item.price === 0 ? "Take it for free" : `Buy for ${priceText(item.price)}`)}
      </ActionButton>
    );
  }

  const picked = offer ?? worn;
  const onShelf = offers.filter((o) => o.counter === counter);
  const groups = [...new Set(onShelf.map((o) => o.group))];

  return (
    <FittingRoom
      slug={pilot.slug}
      owned={owned}
      shown={shown}
      now={fightNumbers(pilot, owned)}
      next={fightNumbers(pilot, shown)}
      selectedId={selectedId}
      onSlot={(item) => select(item.id)}
      detail={
        <ItemDetail
          item={picked}
          hint="Pick something from the shelf to try it on. Trying is free."
          effect={offer ? offer.notes : worn ? `${itemBonusText(worn.bonusType, worn.bonusAmt)}. You are wearing it.` : undefined}
          message={message}
        >
          {offer ? actions(offer) : null}
        </ItemDetail>
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-[14px] text-ink-muted">
          You have <span className="font-semibold tabular-nums text-warning">{credits.toLocaleString("en-US")} credits</span>
        </p>
        <Link href="/inventory" className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-accent underline underline-offset-4">
          Gear Room, {owned.length} of {slotMax}
        </Link>
      </div>
      <ShelfFilter
        label="Counter"
        current={counter}
        onChange={setCounter}
        tabs={COUNTERS.map(({ id, label }) => ({ id, label, count: offers.filter((o) => o.counter === id).length }))}
      />
      {groups.map((group) => (
        <section key={group} className="mb-7" aria-label={group}>
          <h2 className="mb-2.5 text-[15px] font-semibold text-ink">{group}</h2>
          <Shelf>
            {onShelf.filter((o) => o.group === group).map((o) => (
              <GearTile
                key={o.id}
                item={o}
                caption={itemBonusText(o.bonusType, o.bonusAmt)}
                price={priceText(o.price)}
                mark={isLocked(o) ? `Level ${o.level}` : undefined}
                isDimmed={isLocked(o)}
                isSelected={o.id === selectedId}
                onSelect={() => select(o.id)}
              />
            ))}
          </Shelf>
        </section>
      ))}
    </FittingRoom>
  );
}
