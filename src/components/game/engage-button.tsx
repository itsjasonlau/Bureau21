"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { BattleOutcome } from "@/lib/battle-engine";
import { formatSignedStat } from "@/components/format";
import { PilotVersus } from "@/components/game/pilot/pilot-versus";
import type { WornItem } from "@/lib/wardrobe/types";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatTile } from "@/components/ui/stat-tile";

const ROUND_REVEAL_MS = 450;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Props {
  targetCallsign: string;
  targetSlug: string;
  targetWorn: readonly WornItem[];
  you: { callsign: string; slug: string; worn: readonly WornItem[] };
  winPct: number;
  avgRounds: number;
  avgLfRemaining: number;
}

function winTone(winPct: number): { text: string; bar: string } {
  if (winPct >= 70) return { text: "text-success", bar: "bg-success" };
  if (winPct >= 40) return { text: "text-warning", bar: "bg-warning" };
  return { text: "text-danger", bar: "bg-danger" };
}

export function EngageButton({ targetCallsign, targetSlug, targetWorn, you, winPct, avgRounds, avgLfRemaining }: Props) {
  const [loading, setLoading] = useState(false);
  const [outcome, setOutcome] = useState<BattleOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The game will not start this fight at the moment, for example while the rival recovers. */
  const [isRefused, setIsRefused] = useState(false);
  const [rewards, setRewards] = useState<{ xp: number; credits: number; confDelta: number } | null>(null);
  const [revealedRounds, setRevealedRounds] = useState(0);

  // Play the combat log back one round at a time.
  useEffect(() => {
    if (!outcome || revealedRounds >= outcome.rounds.length) return;
    const timer = setTimeout(() => setRevealedRounds((n) => n + 1), ROUND_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [outcome, revealedRounds]);

  async function handleEngage() {
    if (loading) return;
    setLoading(true);
    setError(null);
    setOutcome(null);

    try {
      const res = await fetch("/api/game/battle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCallsign }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Battle failed.");
        setIsRefused(data.isFightClosed === true);
        return;
      }

      const o = data.outcome as BattleOutcome;
      setRevealedRounds(prefersReducedMotion() ? o.rounds.length : 0);
      setOutcome(o);
      setRewards({
        xp: o.attackerXp,
        credits: o.attackerCredits,
        confDelta: o.attackerConfDelta,
      });
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  // ── Post-battle combat log view ──
  if (outcome) {
    const won = outcome.winner === "attacker";
    const revealDone = revealedRounds >= outcome.rounds.length;
    const resultVariant = !revealDone ? "default" : won ? "success" : "danger";
    return (
      <Panel variant={resultVariant} glow className="space-y-3">
        <SectionHeader level={2} title={`You against ${targetCallsign}`} />
        <PilotVersus
          you={you}
          rival={{ callsign: targetCallsign, slug: targetSlug, worn: targetWorn }}
          winner={!revealDone ? undefined : won ? "you" : "rival"}
        />

        {/* Round-by-round log */}
        <ol className="ui-tile space-y-0.5 p-3 font-mono text-[12px] leading-relaxed">
          {outcome.rounds.slice(0, revealedRounds).map((r) => {
            const isPlayerAttacking = r.attacker !== targetCallsign;
            const attackerLabel = isPlayerAttacking ? "You" : r.attacker;
            const defenderLabel = isPlayerAttacking ? r.defender : "you";
            const isCrit = r.crit;

            return (
              <li key={r.round} className="text-ink-muted">
                <span className="text-ink-faint">{r.round}: </span>
                {attackerLabel} attacked{" "}
                <span className="font-bold text-ink">{defenderLabel}</span>{" "}
                for{" "}
                <span className={isCrit ? "font-bold text-warning" : "text-danger"}>
                  {r.damage} damage
                </span>
                {isCrit && <span className="text-warning"> [CRIT]</span>}.{" "}
                <span className="text-ink-faint">({r.defenderLfAfter} Life Force left)</span>
              </li>
            );
          })}

          {/* Final blow / terminal line */}
          {revealDone && outcome.rounds.length > 0 && (
            <li className="mt-1 italic text-warning">
              Fatal: {won ? "You terminate" : `${targetCallsign} terminates you for`}{" "}
              <span className="font-bold text-ink">{won ? targetCallsign : ""}</span>.
            </li>
          )}
        </ol>

        {!revealDone && (
          <div className="text-center">
            <ActionButton variant="secondary" size="sm" onClick={() => setRevealedRounds(outcome.rounds.length)}>
              Skip to result
            </ActionButton>
          </div>
        )}

        {/* Outcome summary: the live region stays mounted so the result is announced once revealed. */}
        <div role="status" className="space-y-2 border-t border-edge pt-3 text-[12px]">
          {revealDone && (
            <>
              <p className={`font-display text-base uppercase tracking-[0.14em] ${won ? "text-success" : "text-danger"}`}>
                {won ? `You defeated ${targetCallsign}.` : `${targetCallsign} defeated you.`}
              </p>
              {rewards && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <StatTile label="Experience earned" value={`+${rewards.xp} XP`} tone="success" />
                  {rewards.credits > 0 && (
                    <StatTile label="Credits looted" tone="warning" value={`+${rewards.credits}`} />
                  )}
                  <StatTile
                    label="Confidence"
                    tone={rewards.confDelta >= 0 ? "accent" : "danger"}
                    value={formatSignedStat(rewards.confDelta)}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Back link */}
        <div className="pt-1 text-center">
          <Link href="/battle" className="inline-flex min-h-[44px] items-center text-[12px] font-semibold text-accent hover:underline">
            ← Back to Battle Arena
          </Link>
        </div>
      </Panel>
    );
  }

  const tone = winTone(winPct);

  // ── Pre-battle: Snoop Analysis + Engage ──
  return (
    <Panel variant="warning" glow>
      <SectionHeader tone="warning" title="Your chances" />
      <div className="mb-1 mt-3 flex items-baseline justify-between gap-4">
        <p className="text-[14px] text-ink">You won {winPct} of 100 test fights at full health.</p>
        <span className={`font-display text-2xl tabular-nums ${tone.text}`}>{winPct}%</span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-surface-sunken">
        <div className={`h-3 rounded-full ${tone.bar}`} style={{ width: `${winPct}%` }} />
      </div>
      <p className="mt-2 text-[14px] text-ink-muted">
        A fight takes about {avgRounds} rounds.{winPct > 0 ? ` When you win, you keep about ${avgLfRemaining} Life Force.` : ""}
      </p>

      {error && (
        <p role="alert" className="mt-3 rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      )}

      <div className="mt-4">
        <ActionButton variant="danger" className="max-w-full [overflow-wrap:anywhere]" onClick={handleEngage} disabled={isRefused} loading={loading} loadingLabel="Fighting">
          {isRefused ? "Not now" : `Fight ${targetCallsign}`}
        </ActionButton>
      </div>
    </Panel>
  );
}
