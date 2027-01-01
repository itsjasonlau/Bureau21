"use client";

import { ConfirmDialog } from "@/components/game/fleet/fleet-dialog";
import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { starterCharacters, type StarterCharacter } from "@/lib/starter-characters";
import { useState, useTransition } from "react";

interface TattooGridProps {
  currentSlug: string;
  credits: number;
  cost: number;
  /** Charges the pilot and changes the look. Resolves to false when nothing was charged. */
  buy: (slug: string) => Promise<boolean>;
}

export function TattooGrid({ currentSlug, credits, cost, buy }: TattooGridProps) {
  const [chosen, setChosen] = useState<StarterCharacter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPaying, startPaying] = useTransition();

  function close() {
    setChosen(null);
    setError(null);
  }

  function pay(character: StarterCharacter) {
    setError(null);
    startPaying(async () => {
      try {
        if (await buy(character.slug)) close();
        else setError("Nothing was charged. Check your credits and try again.");
      } catch {
        setError("Connection error. Check your credits before you try again.");
      }
    });
  }

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {starterCharacters.map((character) => {
          const isCurrent = character.slug === currentSlug;
          return (
            <button
              key={character.slug}
              type="button"
              onClick={() => setChosen(character)}
              disabled={isCurrent || credits < cost}
              className={`w-full rounded-md border p-4 text-left transition ${
                isCurrent
                  ? "border-cyan-700 bg-cyan-950/20"
                  : "border-slate-800 bg-[#0a0d11] hover:border-slate-600 disabled:opacity-50"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 shrink-0">
                  <StarterCharacterPortrait slug={character.slug} size="md" />
                </div>
                <div>
                  <p className="text-[12px] font-bold" style={{ color: character.glow }}>
                    {character.name}
                  </p>
                  <p className="text-[10px] text-slate-400">{character.title}</p>
                  {character.perk && (
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {character.perk.name}: {character.perk.stat} {character.perk.value}
                    </p>
                  )}
                </div>
              </div>
              {isCurrent && <p className="mt-2 text-[10px] font-bold text-cyan-400">CURRENT</p>}
            </button>
          );
        })}
      </div>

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
