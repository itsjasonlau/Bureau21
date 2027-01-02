"use client";

import { ConfirmDialog } from "@/components/game/fleet/fleet-dialog";
import { PilotPicker } from "@/components/game/pilot/pilot-picker";
import { ActionButton } from "@/components/ui/action-button";
import { getStarterCharacter, type StarterCharacter } from "@/lib/starter-characters";
import type { WornItem } from "@/lib/wardrobe/types";
import { useEffect, useRef, useState, useTransition } from "react";

interface TattooGridProps {
  currentSlug: string;
  worn: readonly WornItem[];
  credits: number;
  cost: number;
  /** Charges the pilot and changes the look. Resolves to false when nothing was charged. */
  buy: (slug: string) => Promise<boolean>;
}

export function TattooGrid({ currentSlug, worn, credits, cost, buy }: TattooGridProps) {
  const [selectedSlug, setSelectedSlug] = useState(getStarterCharacter(currentSlug).slug);
  const selected = getStarterCharacter(selectedSlug);
  // A pilot with an unknown stored look sees the first one, and may still buy it.
  const isCurrent = selectedSlug === currentSlug;
  const [chosen, setChosen] = useState<StarterCharacter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [isPaying, startPaying] = useTransition();
  const receiptRef = useRef<HTMLParagraphElement>(null);

  // The button that opened the dialog is now disabled, so it cannot take focus back.
  useEffect(() => {
    if (receipt) receiptRef.current?.focus();
  }, [receipt]);

  function select(slug: string) {
    setReceipt(null);
    setSelectedSlug(slug);
  }

  function close() {
    setChosen(null);
    setError(null);
  }

  function pay(character: StarterCharacter) {
    setError(null);
    startPaying(async () => {
      try {
        if (!(await buy(character.slug))) {
          setError("Nothing was charged. Check your credits and try again.");
          return;
        }
        close();
        setReceipt(`Your look is now ${character.name}. You paid ${cost} credits.`);
      } catch {
        setError("Connection error. Check your credits before you try again.");
      }
    });
  }

  return (
    <>
      <p
        ref={receiptRef}
        role="status"
        tabIndex={-1}
        className={receipt ? "rounded-md border border-emerald-800 bg-emerald-950/30 px-4 py-3 text-[13px] text-emerald-300" : "sr-only"}
      >
        {receipt}
      </p>
      <PilotPicker label="New look" selectedSlug={selectedSlug} currentSlug={currentSlug} worn={worn} onSelect={select} eager>
        <ActionButton variant="primary" disabled={isCurrent || credits < cost} onClick={() => setChosen(selected)}>
          {isCurrent ? "Your current look" : `Change to ${selected.name} for ${cost} credits`}
        </ActionButton>
        {credits < cost ? <p className="mt-2 text-[13px] text-danger">Not enough credits for this change.</p> : null}
      </PilotPicker>

      {chosen && (
        <ConfirmDialog
          title={`Spend ${cost} credits?`}
          confirmLabel={`Pay ${cost} credits`}
          busy={isPaying}
          error={error}
          onConfirm={() => pay(chosen)}
          onClose={close}
        >
          <p>
            Changing your look to {chosen.name} costs {cost} credits. You have {credits.toLocaleString("en-US")}.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
