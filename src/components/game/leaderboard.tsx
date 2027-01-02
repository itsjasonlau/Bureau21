"use client";

import { useEffect, useState } from "react";
import { PilotHoverCard } from "@/components/game/pilot-hover-card";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { Panel } from "@/components/ui/panel";

interface LeaderboardEntry {
  rank: number;
  callsign: string;
  userId: string;
  level: number;
  xp: number;
  characterSlug: string;
  isYou: boolean;
}

const SHORT_ROWS = 3;

/** The leaders and your own row. The rest waits for a press. */
function shortList(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return entries.filter((entry, index) => index < SHORT_ROWS || entry.isYou);
}

async function loadBoard(): Promise<LeaderboardEntry[]> {
  const res = await fetch("/api/game/leaderboard?category=overall");
  if (!res.ok) throw new Error(`leaderboard failed: ${res.status}`);
  return ((await res.json()) as { leaderboard: LeaderboardEntry[] }).leaderboard;
}

export function Leaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [isShowingAll, setIsShowingAll] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    loadBoard()
      .then((loaded) => { if (isCurrent) setEntries(loaded); })
      .catch(() => { if (isCurrent) setHasFailed(true); });
    return () => { isCurrent = false; };
  }, []);

  const short = shortList(entries ?? []);
  const rows = isShowingAll ? entries ?? [] : short;

  return (
    <Panel as="section" padding="none" aria-labelledby="board-heading">
      <h2 id="board-heading" className="flex min-h-[52px] items-center px-4 text-[18px] font-semibold text-ink">Top pilots</h2>
      {hasFailed ? <p role="alert" className="px-4 pb-3 text-[14px] text-danger">The list did not load. Reload the page to try again.</p> : null}
      {!entries && !hasFailed ? <p role="status" className="px-4 pb-3 text-[14px] text-ink-muted">Loading</p> : null}
      {entries?.length === 0 ? <p className="px-4 pb-3 text-[14px] text-ink-muted">No pilots yet.</p> : null}
      <ol className="divide-y divide-edge border-t border-edge">
        {rows.map((entry) => <BoardRow key={entry.userId} entry={entry} />)}
      </ol>
      {entries && entries.length > short.length ? (
        <button
          type="button"
          aria-expanded={isShowingAll}
          onClick={() => setIsShowingAll((current) => !current)}
          className="min-h-[44px] w-full border-t border-edge text-[14px] font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {isShowingAll ? "Show fewer" : `Show all ${entries.length}`}
        </button>
      ) : null}
    </Panel>
  );
}

function BoardRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <li className={`flex items-center gap-3 px-4 py-1.5 ${entry.isYou ? "bg-accent/10" : ""}`}>
      <span className="w-5 flex-none text-right text-[14px] tabular-nums text-ink-muted">{entry.rank}</span>
      <PilotAvatar slug={entry.characterSlug} size={40} decorative />
      <span className="min-w-0 flex-1">
        <PilotHoverCard userId={entry.userId} className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-ink underline-offset-4 [overflow-wrap:anywhere] hover:underline">
          {entry.callsign}{entry.isYou ? " (you)" : ""}
        </PilotHoverCard>
      </span>
      <span className="flex-none text-right text-[14px] tabular-nums text-ink-muted">
        <span className="block font-semibold text-ink">Level {entry.level}</span>
        {entry.xp.toLocaleString("en-US")} XP
      </span>
    </li>
  );
}
