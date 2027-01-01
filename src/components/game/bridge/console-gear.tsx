"use client";

import { useState } from "react";
import type { Console, InventoryItem } from "@/components/game/bridge/use-console";
import { ActionButton } from "@/components/ui/action-button";

const MAX_SLOTS = 20;
const TIER_LABEL: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };
const TIER_CLASS: Record<number, string> = { 1: "rarity-common", 2: "rarity-rare", 3: "rarity-legendary" };
const BONUS: Record<string, string> = {
  credits: "% credits",
  xp: "% XP",
  hull: " hull armor",
  fuel: "% chance to save fuel",
};

interface GearRowProps {
  item: InventoryItem;
  game: Console;
  isConfirming: boolean;
  onConfirming: (id: string | null) => void;
}

function ConfirmDiscard({ item, game, onConfirming }: Omit<GearRowProps, "isConfirming">) {
  return (
    <div role="group" aria-label={`Confirm discarding ${item.name}`} className="flex items-center gap-2">
      <span className="text-[13px] text-danger">Discard for good?</span>
      <ActionButton
        size="sm"
        variant="danger"
        disabled={game.busy}
        aria-label={`Yes, discard ${item.name}`}
        onClick={() => {
          onConfirming(null);
          void game.discard(item);
        }}
      >
        Yes
      </ActionButton>
      <ActionButton size="sm" autoFocus aria-label={`Keep ${item.name}`} onClick={() => onConfirming(null)}>
        Keep
      </ActionButton>
    </div>
  );
}

function GearRow({ item, game, isConfirming, onConfirming }: GearRowProps) {
  const equipLabel = item.equipped ? "Unequip" : "Equip";
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-44">
        <p className={`text-sm font-semibold ${TIER_CLASS[item.tier] ?? "rarity-common"} rarity-text`}>{item.name}</p>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {TIER_LABEL[item.tier]} {item.type}, +{item.bonusAmt}
          {BONUS[item.bonusType]}
          {item.equipped ? ". Equipped" : ""}
        </p>
      </div>
      {isConfirming ? (
        <ConfirmDiscard item={item} game={game} onConfirming={onConfirming} />
      ) : (
        <div className="flex gap-2">
          <ActionButton size="sm" disabled={game.busy} aria-label={`${equipLabel} ${item.name}`} onClick={() => void game.toggleEquip(item)}>
            {equipLabel}
          </ActionButton>
          {item.equipped ? null : (
            <ActionButton size="sm" disabled={game.busy} aria-label={`Discard ${item.name}`} onClick={() => onConfirming(item.id)}>
              Discard
            </ActionButton>
          )}
        </div>
      )}
    </li>
  );
}

export function ConsoleGear({ items, game }: { items: readonly InventoryItem[]; game: Console }) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  if (items.length === 0) {
    return <p className="px-4 py-6 text-sm text-ink-muted">No gear yet. Console actions sometimes find some.</p>;
  }
  return (
    <>
      <ul className="divide-y divide-edge">
        {items.map((item) => (
          <GearRow key={item.id} item={item} game={game} isConfirming={confirmId === item.id} onConfirming={setConfirmId} />
        ))}
      </ul>
      <p className="border-t border-edge px-4 py-3 text-[13px] text-ink-muted">
        {items.length} of {MAX_SLOTS} slots used. One weapon, one armor and one engine can be equipped at a time.
      </p>
    </>
  );
}
