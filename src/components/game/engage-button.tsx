"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FightReport, fightLines } from "@/components/game/fight/fight-report";
import { FightStage, type FightSide } from "@/components/game/fight/fight-stage";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import type { BattleOutcome } from "@/lib/battle-engine";
import { replayOf } from "@/lib/fight/replay";

interface Props {
  targetUserId: string;
  target: FightSide;
  you: FightSide;
  winPct: number;
  avgRounds: number;
  avgLfRemaining: number;
}

function oddsTone(winPct: number): string {
  if (winPct >= 70) return "bg-success";
  return winPct >= 40 ? "bg-warning" : "bg-danger";
}

export function EngageButton({ targetUserId, target, you, winPct, avgRounds, avgLfRemaining }: Props) {
  const router = useRouter();
  const [isCalling, setIsCalling] = useState(false);
  const [fight, setFight] = useState<{ outcome: BattleOutcome; replay: ReturnType<typeof replayOf> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The game will not start this fight at the moment, for example while the rival recovers. */
  const [isRefused, setIsRefused] = useState(false);
  const [needsEmail, setNeedsEmail] = useState(false);

  async function engage() {
    if (isCalling) return;
    setIsCalling(true);
    setError(null);
    try {
      const res = await fetch("/api/game/battle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "The fight did not start.");
        setIsRefused(data.isFightClosed === true);
        setNeedsEmail(data.code === "email_unverified");
        return;
      }
      setFight({ outcome: data.outcome, replay: replayOf(data.outcome) });
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setIsCalling(false);
    }
  }

  return (
    <section aria-label={`Fight ${target.callsign}`} className="space-y-3">
      <FightStage you={you} rival={target} replay={fight?.replay ?? null} isCalling={isCalling} onDone={() => router.refresh()}>
        {fight ? (
          <FightReport replay={fight.replay} rival={target.callsign} lines={fightLines(fight.outcome)}>
            <Link href="/battle" className={actionButtonClass({ variant: "primary" })}>Find another pilot</Link>
            <Link href="/inventory" className={actionButtonClass()}>Change gear</Link>
          </FightReport>
        ) : null}
      </FightStage>

      {!fight && (
        <Panel className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-[16px] font-semibold text-ink">You win {winPct} of 100 test fights at full health.</p>
            <div className="mt-2 h-2 overflow-hidden rounded-chip bg-surface-sunken">
              <div className={`h-full origin-left ${oddsTone(winPct)}`} style={{ transform: `scaleX(${winPct / 100})` }} />
            </div>
            <p className="mt-2 text-[14px] text-ink-muted">
              About {avgRounds} blows.{winPct > 0 ? ` A win leaves you about ${avgLfRemaining} Life Force.` : ""}
            </p>
          </div>
          <ActionButton variant="primary" className="max-w-full [overflow-wrap:anywhere]" onClick={engage} disabled={isRefused} loading={isCalling} loadingLabel="Starting">
            {isRefused ? "Not now" : `Fight ${target.callsign}`}
          </ActionButton>
          {error && (
            <p role="alert" className="w-full text-[14px] text-danger">
              {error} {needsEmail ? <Link href="/battle/simulator" className="font-semibold underline underline-offset-2">Practise in the simulator</Link> : null}
            </p>
          )}
        </Panel>
      )}
    </section>
  );
}
