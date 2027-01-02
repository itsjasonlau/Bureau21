"use client";

import { ConfirmDialog } from "@/components/game/fleet/fleet-dialog";
import { PilotPicker } from "@/components/game/pilot/pilot-picker";
import { Receipt, resultId, type ReceiptData } from "@/components/game/errand/receipt";
import { useArrival } from "@/components/game/errand/use-arrival";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { getStarterCharacter, type StarterCharacter } from "@/lib/starter-characters";
import type { WornItem } from "@/lib/wardrobe/types";
import Link from "next/link";
import { useState, useTransition } from "react";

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
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [isPaying, startPaying] = useTransition();
  const receiptRef = useArrival(receipt);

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
        setReceipt({
          id: resultId(),
          title: `You are now ${character.name}`,
          stamp: "Done",
          isGood: true,
          lines: [{ label: "Paid", value: `${cost} credits` }],
        });
      } catch {
        setError("Connection error. Check your credits before you try again.");
      }
    });
  }

  return (
    <>
      <div ref={receiptRef} role="status" tabIndex={-1} className="scroll-mt-20 outline-none">
        {receipt ? (
          <Paper form="Form 67" subject="Change of appearance">
            <Receipt {...receipt} />
            <Link href="/house" className={actionButtonClass({ variant: "primary", className: "mt-4" })}>See yourself at your House</Link>
          </Paper>
        ) : null}
      </div>
      <PilotPicker label="New look" selectedSlug={selectedSlug} currentSlug={currentSlug} worn={worn} onSelect={select} eager>
        <ActionButton variant="primary" disabled={isCurrent || credits < cost} onClick={() => setChosen(selected)}>
          {isCurrent ? "Your current look" : `Change to ${selected.name} for ${cost} credits`}
        </ActionButton>
        <p className="mt-2 text-[14px] text-ink-muted">
          {isCurrent
            ? "Pick another pilot to change."
            : credits < cost
              ? `You need ${(cost - credits).toLocaleString("en-US")} more credits.`
              : `You have ${credits.toLocaleString("en-US")} credits.`}
        </p>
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
