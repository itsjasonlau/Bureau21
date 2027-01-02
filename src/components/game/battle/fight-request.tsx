"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { RivalRow } from "@/components/game/battle/rival-row";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import type { ArenaMatch, ArenaSearchResult } from "@/lib/arena-search";

export interface FightRefusal { text: string; needsEmail: boolean }

interface FightRequestProps {
  /** Pilots near the player's level, offered before any search. */
  picks: readonly ArenaMatch[];
  initialTarget: string;
  /** Pilots the game refused to start a fight with just now. */
  refused: readonly string[];
  refusal: FightRefusal | null;
  isBusy: boolean;
  onFight: (match: ArenaMatch) => void;
}

/** The form for choosing who to fight: pilots near your level, or a search. */
export function FightRequest({ picks, initialTarget, refused, refusal, isBusy, onFight }: FightRequestProps) {
  const [callsign, setCallsign] = useState(initialTarget);
  const [isSearching, setIsSearching] = useState(false);
  const [found, setFound] = useState<ArenaSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const offered = found?.matches ?? picks;

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!callsign.trim() || isSearching) return;
    setIsSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/game/battle/search?q=${encodeURIComponent(callsign.trim())}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setFound(data as ArenaSearchResult);
      else setError(data.error ?? "Search failed.");
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setIsSearching(false);
    }
  }

  const problem = error ?? refusal?.text;
  return (
    <Paper form="Form 8" subject="Request to fight">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 role="status" className="text-[18px] font-semibold">{offerTitle(found, picks.length)}</h2>
        {found ? <button type="button" onClick={() => setFound(null)} className="min-h-[44px] text-[14px] underline underline-offset-2">Back to pilots near your level</button> : null}
      </div>
      {problem ? (
        <p role="alert" className="mt-2 text-[14px] font-semibold text-[rgb(var(--t-stamp-bad))]">
          {problem} {refusal?.needsEmail ? <Link href="/battle/simulator" className="underline underline-offset-2">Practise in the simulator</Link> : null}
        </p>
      ) : null}
      {offered.length > 0 ? (
        <ul className="mt-1 divide-y divide-[rgb(var(--t-paper-edge))]">
          {offered.map((match) => (
            <RivalRow key={match.userId} match={match} isRefused={refused.includes(match.userId)} isBusy={isBusy} onFight={() => onFight(match)} />
          ))}
        </ul>
      ) : null}
      {found?.hasMore ? <p className="mt-2 text-[14px]">There are more. Type more of the callsign.</p> : null}
      <form onSubmit={search} className="mt-3 flex flex-wrap items-end gap-2 border-t border-[rgb(var(--t-paper-edge))] pt-4 sm:flex-nowrap">
        <label className="min-w-0 flex-1 basis-full text-[14px] font-semibold sm:basis-auto">
          Find a pilot by callsign or pilot ID
          <input
            type="search"
            value={callsign}
            onChange={(event) => setCallsign(event.target.value)}
            maxLength={40}
            className="mt-1 block min-h-[44px] w-full rounded-control border border-[rgb(var(--t-paper-faint))] bg-transparent px-3 text-[16px] font-normal focus:outline focus:outline-2 focus:outline-[rgb(var(--t-paper-ink))]"
          />
        </label>
        <ActionButton type="submit" disabled={!callsign.trim()} loading={isSearching} loadingLabel="Searching" className="w-full sm:w-auto">Search</ActionButton>
      </form>
    </Paper>
  );
}

function offerTitle(found: ArenaSearchResult | null, picks: number): string {
  if (!found) return picks > 0 ? "Pilots near your level" : "No pilots near your level yet. Search for one below.";
  if (found.matches.length === 0) return "No pilot matches that.";
  return found.matches.length === 1 ? "1 pilot found" : `${found.matches.length} pilots found`;
}
