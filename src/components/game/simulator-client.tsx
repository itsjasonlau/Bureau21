"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FightReport } from "@/components/game/fight/fight-report";
import { FightStage, type FightSide } from "@/components/game/fight/fight-stage";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import type { FightReplay } from "@/lib/fight/replay";

type Prize = "xp" | "credits";

interface Session { replay: FightReplay; prize: Prize; paid: number; level: number; hasLevelled: boolean }

interface Props {
  you: FightSide;
  initial: { trainsRemaining: number; maxTrains: number; creditReward: number; xpReward: number; level: number };
}

const PRIZES: readonly { key: Prize; label: string }[] = [{ key: "xp", label: "XP" }, { key: "credits", label: "Credits" }];
const HOLOGRAM = "Your hologram";

export function SimulatorClient({ you, initial }: Props) {
  const router = useRouter();
  const [left, setLeft] = useState(initial.trainsRemaining);
  const [prize, setPrize] = useState<Prize>("xp");
  const [isCalling, setIsCalling] = useState(false);
  /** The report is on screen, so the next fight may start. */
  const [isTold, setIsTold] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const level = session?.level ?? initial.level;
  const pays = { xp: initial.xpReward, credits: initial.creditReward };

  async function fight() {
    if (isCalling || left <= 0) return;
    setIsCalling(true);
    setError(null);
    setSession(null);
    try {
      const res = await fetch("/api/game/battle/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: prize }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "The simulator did not start.");
        return;
      }
      setIsTold(false);
      setLeft(data.trainsRemaining);
      setSession({ replay: data.replay, prize, paid: prize === "xp" ? data.xpGain : data.creditsGain, level: data.level, hasLevelled: data.level > level });
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setIsCalling(false);
    }
  }

  const again = left > 0
    ? <ActionButton variant="primary" onClick={fight} loading={isCalling} loadingLabel="Starting">{session ? "Fight again" : "Start the fight"}</ActionButton>
    : null;

  return (
    <div className="space-y-3">
      <FightStage you={you} rival={{ ...you, callsign: HOLOGRAM }} isHologram replay={session?.replay ?? null} isCalling={isCalling} onDone={() => { setIsTold(true); router.refresh(); }}>
        {session ? (
          <FightReport
            replay={session.replay}
            rival="your hologram"
            isPractice
            lines={[
              { label: session.prize === "xp" ? "XP" : "Credits", value: `+${session.paid.toLocaleString("en-US")}` },
              ...(session.hasLevelled ? [{ label: "New level", value: `${session.level}` }] : []),
              { label: "Fights left today", value: `${left}` },
            ]}
          >
            {again}
            {session.hasLevelled ? <Link href="/lobby" className={actionButtonClass()}>Spend your points</Link> : null}
            <Link href="/battle" className={actionButtonClass()}>Fight a real pilot</Link>
          </FightReport>
        ) : null}
      </FightStage>

      {isTold && !isCalling ? (
        <Panel>
          <fieldset>
            <legend className="text-[16px] font-semibold text-ink">What do you want to win?</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {PRIZES.map(({ key, label }) => (
                <label key={key} className="flex min-h-[56px] cursor-pointer items-center justify-between gap-2 rounded-control border border-edge px-4 text-ink has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
                  <input type="radio" name="prize" value={key} checked={prize === key} onChange={() => setPrize(key)} className="sr-only" />
                  <span className="text-[14px]">{label}</span>
                  <span className="text-[18px] font-semibold tabular-nums">+{pays[key].toLocaleString("en-US")}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-ink-muted">
              {left > 0 ? `${left} of ${initial.maxTrains} fights left today. A loss pays half.` : "No fights left today. They come back at midnight, Hong Kong time."}
            </p>
            {session ? null : again}
          </div>
        </Panel>
      ) : null}
      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
    </div>
  );
}
