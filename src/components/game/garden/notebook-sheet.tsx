"use client";

import { displayLogMessage } from "@/lib/hydroponics/display";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { formatWait } from "@/lib/garden/growth";
import { JOURNAL } from "@/lib/garden/journal";
import { Sheet } from "./sheet";

const LATELY = 6;
const MINUTE_MS = 60_000;

/** Fills itself in as the player tries things. Blank pages only say what to try. */
export function NotebookSheet({ state, now, onClose }: { state: HydroponicsGameState; now: number; onClose: () => void }) {
  const found = JOURNAL.filter((e) => e.isFound(state));
  const blank = JOURNAL.filter((e) => !e.isFound(state));
  const lately = state.eventLog.filter((e) => e.type === "harvest" || e.type === "event").slice(-LATELY).reverse();
  return (
    <Sheet title="Field notebook" note={`${found.length} of ${JOURNAL.length} pages written`} onClose={onClose}>
      <ol className="space-y-3">
        {[...found].reverse().map((e) => (
          <li key={e.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_0_#e5d8b6]">
            <h3 className="font-bold leading-snug">{e.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed">{e.fact}</p>
            <p className="mt-2 border-t border-dashed border-[#d5c7a4] pt-2 text-sm leading-relaxed text-[#1e6b52]"><strong>In your garden:</strong> {e.garden}</p>
            <a href={e.source.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-xs text-[#4b665b] underline underline-offset-2">Source: {e.source.name}</a>
          </li>
        ))}
      </ol>
      {blank.length > 0 && (
        <>
          <h3 className="mb-1.5 mt-5 font-bold">Blank pages</h3>
          <ul className="space-y-1.5">{blank.map((e) => <li key={e.id} className="rounded-xl border border-dashed border-[#cbbb93] px-3 py-2 text-sm text-[#4b665b]">{e.hint}</li>)}</ul>
        </>
      )}
      {lately.length > 0 && (
        <>
          <h3 className="mb-1.5 mt-5 font-bold">Lately</h3>
          <ul className="space-y-1 text-sm">{lately.map((e, i) => <li key={`${e.timestamp}-${i}`} className="flex justify-between gap-3"><span>{displayLogMessage(e.message)}</span><span className="shrink-0 text-[#4b665b]">{now - e.timestamp < MINUTE_MS ? "just now" : `${formatWait(now - e.timestamp)} ago`}</span></li>)}</ul>
        </>
      )}
    </Sheet>
  );
}
