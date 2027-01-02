"use client";

import { ReportButton } from "@/components/game/report-button";
import { countOf } from "@/components/game/sheet/amount";
import { Panel } from "@/components/ui/panel";
import type { SyndicateInfo } from "./types";

/** The server sends the largest ones only. */
const LIST_LIMIT = 20;

export function SyndicateList({ list, ownId, pilotId }: { list: readonly SyndicateInfo[]; ownId: string | null; pilotId: string }) {
  return (
    <Panel>
      <h2 className="text-[18px] font-semibold text-ink">{list.length >= LIST_LIMIT ? `The ${LIST_LIMIT} largest syndicates` : "Syndicates on the station"}</h2>
      {list.length === 0 ? <p className="mt-2 text-[16px] text-ink-muted">There are none yet. Yours could be the first.</p> : (
        <ul className="mt-2 divide-y divide-edge">
          {list.map((syndicate) => (
            <li key={syndicate.id} className="py-4 last:pb-0">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-[16px] font-semibold text-ink [overflow-wrap:anywhere]">{syndicate.name}</h3>
                  <p className="mt-0.5 text-[14px] text-ink-muted">Tag <strong className="font-semibold text-ink">{syndicate.tag}</strong>{syndicate.id === ownId ? ", yours" : ""}</p>
                  {syndicate.description ? <p className="mt-1 max-w-[65ch] text-[14px] text-ink-muted [overflow-wrap:anywhere]">{syndicate.description}</p> : null}
                </div>
                <p className="shrink-0 text-[16px] font-semibold tabular-nums text-ink">{countOf(syndicate.memberCount, "pilot")}</p>
              </div>
              {syndicate.leaderId !== pilotId ? (
                <div className="mt-2 flex flex-wrap gap-2"><ReportButton contentType="syndicate" contentId={syndicate.id} name={`syndicate ${syndicate.name}`} /></div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
