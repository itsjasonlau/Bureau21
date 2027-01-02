"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ArenaMatch, ArenaSearchResult } from "@/lib/arena-search";
import type { BattleOutcome } from "@/lib/battle-engine";
import { FightReport, fightLines } from "@/components/game/fight/fight-report";
import { FightStage } from "@/components/game/fight/fight-stage";
import { PilotAvatar, PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import styles from "@/components/game/pilot/pilot.module.css";
import { PilotStage } from "@/components/game/pilot/pilot-stage";
import type { WornItem } from "@/lib/wardrobe/types";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { replayOf, type FightReplay } from "@/lib/fight/replay";

interface Props {
  initialLogs: Array<{
    id: string;
    opponentName: string;
    result: string;
    xpGained: number;
    creditsGained: number;
    roundsCount: number;
    createdAt: string;
  }>;
  you: { callsign: string; slug: string; worn: readonly WornItem[] };
  watchlistCount: number;
  initialTarget?: string;
}

const LINK_CLASS = "font-semibold text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent";
export function BattleHub({ initialLogs, you, watchlistCount, initialTarget }: Props) {
  const [callsign, setCallsign] = useState(initialTarget ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [fought, setFought] = useState<{ outcome: BattleOutcome; replay: FightReplay } | null>(null);
  const [rival, setRival] = useState<ArenaMatch | null>(null);
  const [found, setFound] = useState<ArenaSearchResult | null>(null);
  /** Pilots the game refused to start a fight with just now. */
  const [refused, setRefused] = useState<readonly string[]>([]);
  const [logs, setLogs] = useState(initialLogs);
  const [needsEmail, setNeedsEmail] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!callsign.trim() || loading) return;
    setLoading(true);
    setError(null);
    setFought(null);
    setFound(null);
    setRefused([]);

    try {
      const res = await fetch(`/api/game/battle/search?q=${encodeURIComponent(callsign.trim())}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Search failed.");
        return;
      }
      const result = data as ArenaSearchResult;
      if (result.matches.length === 0) {
        setError("No pilot matches that callsign or pilot ID.");
        return;
      }
      setFound(result);
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function fight(target: ArenaMatch) {
    setLoading(true);
    setError(null);
    setFought(null);
    // Both pilots take the floor at once, while the game decides the fight.
    setRival(target);

    try {
      const res = await fetch("/api/game/battle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: target.userId }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "The fight did not start.");
        setRival(null);
        setNeedsEmail(data.code === "email_unverified");
        if (data.isFightClosed === true) setRefused((current) => [...current, target.userId]);
        return;
      }

      setFound(null);
      setFought({ outcome: data.outcome, replay: replayOf(data.outcome) });
    } catch {
      setRival(null);
      setError("Connection error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  /** The list tells the result only after the fight has. */
  function logFight() {
    router.refresh();
    if (!fought || !rival) return;
    const { outcome } = fought;
    const entry = {
      id: Date.now().toString(),
      opponentName: rival.callsign,
      result: outcome.winner === "attacker" ? "win" : "loss",
      xpGained: outcome.attackerXp,
      creditsGained: outcome.attackerCredits,
      roundsCount: outcome.totalRounds,
      createdAt: new Date().toISOString(),
    };
    setLogs((current) => [entry, ...current.slice(0, 4)]);
  }

  function leaveFloor() {
    setRival(null);
    setFought(null);
  }

  return (
    <div className="space-y-3">
      {rival ? (
        <FightStage
          you={you}
          rival={{ callsign: rival.callsign, slug: rival.characterSlug, worn: rival.worn }}
          replay={fought?.replay ?? null}
          isCalling={loading}
          onDone={logFight}
        >
          {fought ? (
            <FightReport replay={fought.replay} rival={rival.callsign} lines={fightLines(fought.outcome)}>
              <ActionButton variant="primary" onClick={leaveFloor}>Find another pilot</ActionButton>
              <Link href={`/pilot/${rival.userId}`} className={actionButtonClass()}>See their profile</Link>
            </FightReport>
          ) : null}
        </FightStage>
      ) : (
      <Panel>
        <div className={styles.ready} style={pilotColour(you.slug)}>
          <div className={styles.readyLive}>
            <PilotStage slug={you.slug} worn={you.worn}>
              <PilotFigure slug={you.slug} sizes="(max-width: 639px) 112px, 200px" />
            </PilotStage>
          </div>
          <SectionHeader level={2} title="Pick a fight" />
          <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-ink-muted">
            Find a pilot and attack for XP and credits. Set your{" "}
            <Link href="/battle/settings" className={LINK_CLASS}>combat settings</Link>{" "}
            first, or practise in the{" "}
            <Link href="/battle/simulator" className={LINK_CLASS}>simulator</Link>.
          </p>

          <form onSubmit={handleSearch} className="mt-3 flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <label htmlFor="battle-target" className="sr-only">
              Target:
            </label>
            <input
              id="battle-target"
              aria-label="Target callsign or pilot ID"
              type="text"
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              placeholder="Callsign or pilot ID"
              maxLength={40}
              className="min-h-[44px] min-w-0 flex-1 rounded-control border border-edge bg-surface-sunken px-3 text-base text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-[13px]"
            />
            <ActionButton
              type="submit"
              disabled={!callsign.trim()}
              loading={loading}
              loadingLabel="Please wait"
              className="w-full sm:w-auto"
            >
              Search
            </ActionButton>
          </form>
        </div>

        {found && (
          <div className="mt-3">
            <p role="status" className="text-[12px] text-ink-muted">
              {found.hasMore
                ? `Showing the first ${found.matches.length} pilots. Type more of the callsign to narrow it down.`
                : `${found.matches.length} pilot${found.matches.length === 1 ? "" : "s"} found. Pick who to fight.`}
            </p>
            <ul className="mt-2 space-y-1">
              {found.matches.map((match) => (
                <li key={match.userId} className="ui-tile flex items-center justify-between gap-2 px-3 py-1.5 text-[12px]">
                  <PilotAvatar slug={match.characterSlug} size={44} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/pilot/${match.userId}`} className={`${LINK_CLASS} block truncate`}>
                      {match.callsign}
                    </Link>
                    <span className="text-ink-faint">
                      Level {match.level} · ID {match.pilotId}
                    </span>
                  </div>
                  <ActionButton
                    variant="danger"
                    size="sm"
                    disabled={loading || refused.includes(match.userId)}
                    onClick={() => fight(match)}
                    aria-label={`Fight ${match.callsign}`}
                  >
                    {refused.includes(match.userId) ? "Not now" : "Fight"}
                  </ActionButton>
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-[14px] text-danger">
            {error} {needsEmail ? <Link href="/battle/simulator" className="font-semibold underline underline-offset-2">Practise in the simulator</Link> : null}
          </p>
        )}
      </Panel>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Panel className="flex flex-col">
          <SectionHeader title="Watchlist" />
          <p className="mb-3 mt-2 flex-1 text-[14px] leading-relaxed text-ink-muted">
            {watchlistCount === 0 ? "Nobody on it yet. Add pilots you want to fight again." : `You are watching ${watchlistCount} ${watchlistCount === 1 ? "pilot" : "pilots"}.`}
          </p>
          <div><Link href="/battle/watchlist" className={actionButtonClass({ size: "sm" })}>Open watchlist</Link></div>
        </Panel>
        <Panel className="flex flex-col">
          <SectionHeader title="Scanner" />
          <p className="mb-3 mt-2 flex-1 text-[14px] leading-relaxed text-ink-muted">Look for pilots by level, strength and more.</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/battle/scanner" className={actionButtonClass({ size: "sm" })}>New scan</Link>
            <Link href="/battle/scanner?cached=true" className={actionButtonClass({ size: "sm" })}>Last scan</Link>
          </div>
        </Panel>
      </div>

      {/* ── Recent Battles ── */}
      {logs.length > 0 && (
        <Panel padding="sm">
          <SectionHeader level={2} title="Last fights" className="mb-2" />
          <ul className="space-y-1">
            {logs.map((log) => {
              const isWin = log.result === "win";
              return (
                <li key={log.id} className="ui-tile flex items-center justify-between gap-2 px-2 py-1.5 text-[14px]">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`rounded-chip px-1.5 py-0.5 text-[12px] font-bold uppercase ${
                        isWin ? "bg-success/15 text-success" : "bg-danger/15 text-danger"
                      }`}
                    >
                      {log.result}
                    </span>
                    <span className="truncate text-ink">vs {log.opponentName}</span>
                  </div>
                  <div className="shrink-0 tabular-nums text-ink-faint">
                    +{log.xpGained} XP, {log.roundsCount} blows
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </div>
  );
}
