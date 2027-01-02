"use client";

import { useEffect, useState } from "react";
import { PilotHoverCard } from "@/components/game/pilot-hover-card";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { Panel } from "@/components/ui/panel";

type LeaderboardEntry = {
  rank: number;
  callsign: string;
  userId: string;
  level: number;
  xp: number;
  credits: number;
  kills: number;
  sector: string;
  characterSlug: string;
  isYou: boolean;
};

type Category = "overall" | "pvp" | "wealth" | "xp";

const CATEGORIES: { key: Category; label: string; color: string; activeColor: string }[] = [
  { key: "overall", label: "Overall", color: "text-ink-muted", activeColor: "bg-accent/15 text-accent ring-1 ring-inset ring-accent/40" },
  { key: "pvp",     label: "Kills", color: "text-ink-muted", activeColor: "bg-danger/15 text-danger ring-1 ring-inset ring-danger/40" },
  { key: "wealth",  label: "Wealth", color: "text-ink-muted", activeColor: "bg-warning/15 text-warning ring-1 ring-inset ring-warning/40" },
  { key: "xp",      label: "Experience", color: "text-ink-muted", activeColor: "bg-success/15 text-success ring-1 ring-inset ring-success/40" },
];

// Value colour per column: the column the current category ranks by is toned, the rest stay muted.
const COLUMN_TONE: Record<string, string> = {
  level: "text-accent",
  xp: "text-success",
  credits: "text-warning",
  kills: "text-danger",
};

function columnClass(column: string, highlighted: string): string {
  return column === highlighted ? `${COLUMN_TONE[column]} font-semibold` : "text-ink-muted";
}

// Highlight column based on category
const HIGHLIGHT: Record<Category, string> = {
  overall: "level",
  pvp: "kills",
  wealth: "credits",
  xp: "xp",
};

const COMPACT_ROWS = 5;

/** The leaders and your own row, which is all a narrow rail needs until asked for more. */
function shortList(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return entries.filter((entry, index) => index < COMPACT_ROWS || entry.isYou);
}

interface LeaderboardProps {
  compact?: boolean;
}

export function Leaderboard({ compact = false }: LeaderboardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [category, setCategory] = useState<Category>("overall");
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(!compact);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/game/leaderboard?category=${category}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => { if (!cancelled && d) setEntries(d.leaderboard); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [category]);

  function switchCategory(cat: Category) {
    if (cat !== category) {
      setLoading(true);
      setCategory(cat);
    }
  }

  const hl = HIGHLIGHT[category];
  const rows = showAll ? entries : shortList(entries);

  return (
    <Panel as="section" padding={compact ? "sm" : "lg"}>
      {compact ? (
        <h2 className="mb-2 px-1 pt-1 font-display text-sm uppercase tracking-[0.06em] text-ink">Commander Board</h2>
      ) : (
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Galactic Ranking</p>
          <h2 className="mt-1 font-display text-2xl uppercase text-ink">Commander Board</h2>
        </div>
      )}

      {/* Category tabs */}
      {!compact && (
        <div className="mb-4 flex flex-wrap gap-1 rounded-control border border-edge bg-surface-sunken p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => switchCategory(cat.key)}
              className={`min-h-[44px] rounded-control px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                category === cat.key ? cat.activeColor : `${cat.color} hover:bg-surface-raised hover:text-ink`
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="py-4 text-center text-sm text-ink-muted">Loading rankings...</p>
      ) : entries.length === 0 ? (
        <p className="py-4 text-center text-sm text-ink-muted">No pilots registered yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={compact ? "w-full text-xs" : "w-full text-sm"}>
            <thead>
              <tr className={`border-b border-edge uppercase text-ink-faint ${compact ? "text-[11px] tracking-[0.08em]" : "text-[11px] tracking-[0.2em]"}`}>
                <th className="pb-2 pr-3 text-left">#</th>
                <th className="pb-2 pr-3 text-left">Callsign</th>
                <th className="pb-2 pr-3 text-right">Lvl</th>
                <th className="pb-2 pr-3 text-right">XP</th>
                {!compact && <th className="pb-2 pr-3 text-right">Credits</th>}
                {!compact && <th className="pb-2 pr-3 text-right">Kills</th>}
                {!compact && <th className="pb-2 text-left hidden md:table-cell">Sector</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <tr
                  key={entry.rank}
                  className={`border-b border-edge/60 transition-colors ${
                    entry.isYou ? "bg-accent/10" : "hover:bg-surface-raised/60"
                  }`}
                >
                  <td className="whitespace-nowrap py-0.5 pr-3 tabular-nums">
                    {entry.rank === 1 ? (
                      <span className="text-warning font-bold">⚑ 1</span>
                    ) : entry.rank === 2 ? (
                      <span className="text-ink font-bold">2</span>
                    ) : entry.rank === 3 ? (
                      <span className="text-warning/75 font-bold">3</span>
                    ) : (
                      <span className="text-ink-faint">{entry.rank}</span>
                    )}
                  </td>
                  <td className="py-0.5 pr-3">
                    <span className="flex items-center gap-2">
                      <PilotAvatar slug={entry.characterSlug} size={compact ? 32 : 40} />
                      <PilotHoverCard
                        userId={entry.userId}
                        className={entry.isYou ? "inline-flex min-h-[44px] min-w-[5rem] items-center [overflow-wrap:anywhere] text-accent font-semibold underline decoration-accent/40 underline-offset-2 hover:decoration-accent cursor-pointer" : "inline-flex min-h-[44px] min-w-[5rem] items-center [overflow-wrap:anywhere] text-ink underline decoration-edge-strong underline-offset-2 hover:text-accent hover:decoration-accent/60 cursor-pointer"}
                      >
                        {entry.callsign}
                      </PilotHoverCard>
                      {entry.isYou && (
                        <span className="ml-1.5 rounded-chip border border-accent/40 bg-accent/10 px-1 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent">
                          You
                        </span>
                      )}
                    </span>
                  </td>
                  <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("level", hl)}`}>{entry.level}</td>
                  <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("xp", hl)}`}>{entry.xp.toLocaleString("en-US")}</td>
                  {!compact && <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("credits", hl)}`}>{entry.credits.toLocaleString("en-US")}</td>}
                  {!compact && <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("kills", hl)}`}>{entry.kills}</td>}
                  {!compact && <td className="py-0.5 text-ink-muted hidden md:table-cell">{entry.sector}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {compact && !loading && entries.length > shortList(entries).length ? (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((current) => !current)}
          className="min-h-[44px] w-full text-[13px] font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {showAll ? "Show fewer" : `Show all ${entries.length}`}
        </button>
      ) : null}
    </Panel>
  );
}
