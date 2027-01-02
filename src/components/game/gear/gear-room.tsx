"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { itemBonusText } from "@/lib/item-bonus";
import { GEAR_SLOTS, fightNumbers, isWearable, takeOff, tryOn, type FightBase, type GearItem } from "@/lib/wardrobe/try-on";
import { FittingRoom, GearTile, ItemDetail, Shelf, ShelfFilter } from "./fitting-room";
import { gearRequest } from "./gear-request";
import { SpecialItemOverlay } from "./special-item";

type Filter = "all" | (typeof GEAR_SLOTS)[number] | "special";

const FILTER_NAMES: Record<Filter, string> = {
  all: "All", weapon: "Weapons", armor: "Armor", shield: "Shields", engine: "Engines", special: "Special",
};
const FILTERS = Object.keys(FILTER_NAMES) as Filter[];

interface GearRoomProps {
  initialItems: GearItem[];
  slotMax: number;
  pilot: FightBase & { id: string; callsign: string; slug: string };
}

/** Everything the pilot owns. Tap a piece to try it on, then wear it. */
export function GearRoom({ initialItems, slotMax, pilot }: GearRoomProps) {
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const selected = items.find((i) => i.id === selectedId) ?? null;
  const isOnTrial = selected !== null && isWearable(selected.type) && !selected.equipped;
  const shown = selected && isOnTrial ? tryOn(items, selected) : items;

  function select(item: GearItem) {
    if (isBusy) return;
    setSelectedId(item.id === selectedId ? null : item.id);
    setIsConfirming(false);
    setMessage(null);
  }

  async function wear(item: GearItem, equip: boolean) {
    setIsBusy(true);
    setMessage(null);
    const reply = await gearRequest<{ inventory: GearItem[] }>("/api/game/inventory/equip", "POST", { itemId: item.id, equip });
    setIsBusy(false);
    if (!reply.ok) return setMessage({ text: reply.error, isError: true });
    // The order on the shelf stays as it was, so nothing jumps away under the finger.
    setItems((current) => (equip ? current.map((i) => ({ ...i, equipped: i.id === item.id || (i.equipped && i.type !== item.type) })) : takeOff(current, item.id)));
    setMessage({ text: equip ? `You are wearing ${item.name}.` : `${item.name} is off.`, isError: false });
  }

  async function discard(item: GearItem) {
    setIsBusy(true);
    const reply = await gearRequest(`/api/game/inventory/${item.id}`, "DELETE");
    setIsBusy(false);
    setIsConfirming(false);
    if (!reply.ok) return setMessage({ text: reply.error, isError: true });
    setItems((current) => current.filter((i) => i.id !== item.id));
    setSelectedId(null);
    setMessage({ text: `${item.name} discarded.`, isError: false });
  }

  function actions(item: GearItem) {
    if (!isWearable(item.type)) return <ActionButton size="sm" variant="primary" onClick={() => setIsReading(true)}>Look closer</ActionButton>;
    if (item.equipped) return <ActionButton size="sm" loading={isBusy} onClick={() => void wear(item, false)}>Take it off</ActionButton>;
    if (isConfirming) {
      return (
        <>
          <ActionButton size="sm" onClick={() => setIsConfirming(false)}>Keep it</ActionButton>
          <ActionButton size="sm" variant="danger" loading={isBusy} onClick={() => void discard(item)}>Discard for good</ActionButton>
        </>
      );
    }
    return (
      <>
        <ActionButton size="sm" variant="primary" loading={isBusy} onClick={() => void wear(item, true)}>Wear it</ActionButton>
        <ActionButton size="sm" disabled={isBusy} onClick={() => setIsConfirming(true)}>Discard</ActionButton>
      </>
    );
  }

  const count = (id: Filter) => (id === "all" ? items.length : items.filter((i) => i.type === id).length);
  // The last item of a kind may just have been discarded.
  const shelf = count(filter) > 0 ? filter : "all";
  const visible = shelf === "all" ? items : items.filter((i) => i.type === shelf);

  return (
    <>
      <FittingRoom
        slug={pilot.slug}
        owned={items}
        shown={shown}
        now={fightNumbers(pilot, items)}
        next={fightNumbers(pilot, shown)}
        selectedId={selectedId}
        onSlot={select}
        detail={
          <ItemDetail
            item={selected}
            hint="Pick something from your locker to try it on."
            effect={selected ? `${itemBonusText(selected.bonusType, selected.bonusAmt)}.` : undefined}
            message={message}
          >
            {selected ? actions(selected) : null}
          </ItemDetail>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className="text-[14px] text-ink-muted">
            <span className="font-semibold text-ink">{items.length}</span> of {slotMax} slots used
            {items.length >= slotMax ? ". Discard something to make room." : ""}
          </p>
          <Link href="/station/armory" className={actionButtonClass({ size: "sm" })}>Go to the Armory</Link>
        </div>
        <ShelfFilter
          label="Show"
          current={shelf}
          onChange={setFilter}
          tabs={FILTERS.filter((id) => id === "all" || count(id) > 0).map((id) => ({ id, label: FILTER_NAMES[id], count: count(id) }))}
        />
        {visible.length === 0 ? (
          <p className="rounded-panel border border-dashed border-edge-strong px-6 py-12 text-center text-[14px] leading-relaxed text-ink-muted">
            Your locker is empty. Buy gear at the Armory, or find some on patrol.
          </p>
        ) : (
          <Shelf>
            {visible.map((item) => (
              <GearTile
                key={item.id}
                item={item}
                caption={itemBonusText(item.bonusType, item.bonusAmt)}
                mark={item.equipped ? "Worn" : undefined}
                isSelected={item.id === selectedId}
                onSelect={() => select(item)}
              />
            ))}
          </Shelf>
        )}
      </FittingRoom>
      {isReading && selected ? (
        <SpecialItemOverlay item={selected} pilotCallsign={pilot.callsign} pilotId={pilot.id} onClose={() => setIsReading(false)} />
      ) : null}
    </>
  );
}
