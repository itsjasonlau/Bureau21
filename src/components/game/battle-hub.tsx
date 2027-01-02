"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FightRequest, type FightRefusal } from "@/components/game/battle/fight-request";
import { LastFights, type FightLog } from "@/components/game/battle/last-fights";
import { FightReport, fightLines } from "@/components/game/fight/fight-report";
import { FightStage, type FightSide } from "@/components/game/fight/fight-stage";
import { PilotBay } from "@/components/game/pilot-bay";
import { useRefreshWhile } from "@/components/use-refresh-while";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import type { ArenaMatch } from "@/lib/arena-search";
import type { BattleOutcome } from "@/lib/battle-engine";
import { replayOf, type FightReplay } from "@/lib/fight/replay";

interface Props {
  logs: readonly FightLog[];
  you: FightSide;
  life: { left: number; max: number; needed: number };
  picks: readonly ArenaMatch[];
  initialTarget?: string;
}

const REFUSED_REST_MS = 60_000;
const HEALING = "It heals 1 every 2 minutes.";

export function BattleHub({ logs, you, life, picks, initialTarget = "" }: Props) {
  const router = useRouter();
  const [isCalling, setIsCalling] = useState(false);
  const [refusal, setRefusal] = useState<FightRefusal | null>(null);
  const [refused, setRefused] = useState<readonly string[]>([]);
  const [rival, setRival] = useState<ArenaMatch | null>(null);
  const [fought, setFought] = useState<{ outcome: BattleOutcome; replay: FightReplay } | null>(null);
  const isHurt = life.left < life.needed;
  useRefreshWhile(isHurt && rival === null);

  async function fight(target: ArenaMatch) {
    if (isCalling) return;
    setIsCalling(true);
    setRefusal(null);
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
        setRival(null);
        setRefusal({ text: data.error ?? "The fight did not start.", needsEmail: data.code === "email_unverified" });
        if (data.isFightClosed === true) restPilot(target.userId);
        router.refresh();
        return;
      }
      setFought({ outcome: data.outcome, replay: replayOf(data.outcome) });
    } catch {
      setRival(null);
      setRefusal({ text: "Connection error. Try again.", needsEmail: false });
    } finally {
      setIsCalling(false);
    }
  }

  /** The reason can pass at any time, so the button comes back after a minute. */
  function restPilot(userId: string) {
    setRefused((current) => [...current, userId]);
    setTimeout(() => setRefused((current) => current.filter((id) => id !== userId)), REFUSED_REST_MS);
  }

  function leaveFloor() {
    setRival(null);
    setFought(null);
  }

  if (rival) {
    return (
      <div className="mx-auto max-w-4xl">
        <FightStage
          you={you}
          rival={{ callsign: rival.callsign, slug: rival.characterSlug, worn: rival.worn }}
          replay={fought?.replay ?? null}
          isCalling={isCalling}
          onDone={() => router.refresh()}
        >
          {fought ? (
            <FightReport replay={fought.replay} rival={rival.callsign} lines={fightLines(fought.outcome)}>
              <ActionButton variant="primary" onClick={leaveFloor}>Find another pilot</ActionButton>
              <Link href={`/pilot/${rival.userId}`} className={actionButtonClass()}>See their profile</Link>
            </FightReport>
          ) : null}
        </FightStage>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
      <PilotBay pilot={you} label="Life Force" left={life.left} max={life.max} note={isHurt ? `You need ${life.needed} to attack. ${HEALING}` : `You keep the damage you take. ${HEALING}`} />
      <div className="space-y-4">
        <FightRequest picks={picks} initialTarget={initialTarget} refused={refused} refusal={refusal} isBusy={isCalling || isHurt} onFight={fight} />
        <LastFights logs={logs} />
      </div>
    </div>
  );
}
