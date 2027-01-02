"use client";

import { useEffect, useMemo, useState } from "react";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { PilotStage, type StageMove } from "@/components/game/pilot/pilot-stage";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper, Stamp } from "@/components/ui/paper";
import { useNow } from "@/components/use-now";
import { GYM_TRAINING } from "@/lib/balance";
import { GAME_CONSTANTS } from "@/lib/constants";
import { missedGymDays, nextGymStreak } from "@/lib/gym";
import { hktDayNumber } from "@/lib/hkt";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./gym.module.css";

type Training = keyof typeof GYM_TRAINING;

interface GymLogEntry { training: string; gain: number; energyCost: number; createdAt: string }

interface GymState {
  gymEnergy: number;
  energyBreakdown: { foundation: number; enduranceBonus: number; streakBonus: number; max: number };
  hoursUntilReset: number;
  gymStreak: number;
  lastGymAt: string | null;
  strength: number;
  speed: number;
  endurance: number;
  panic: number;
  gymLogs: GymLogEntry[];
}

interface Props {
  pilot: { slug: string; worn: readonly WornItem[] };
  initial: GymState;
  /** Server render time (epoch ms), so the first client render matches the server. */
  serverNow: number;
}

interface Program { key: Training; name: string; does: string; stat: "strength" | "speed" | "endurance" | "panic"; move: StageMove["name"] }

const PROGRAMS: readonly Program[] = [
  { key: "strength", name: "Strength", does: "Hit harder and take less damage", stat: "strength", move: "fight-punch" },
  { key: "speed", name: "Speed", does: "Strike first and dodge more", stat: "speed", move: "fight-dodge" },
  { key: "endurance", name: "Endurance", does: "More gym energy every day", stat: "endurance", move: "admire" },
  { key: "panic_control", name: "Panic", does: "Bring it down and fewer critical hits land on you", stat: "panic", move: "admire" },
];
const LONGEST_STREAK = 30;
const WEEK_DAYS = 7;
const DAY_MS = 86_400_000;
const REFRESH_MS = 60_000;
const GAIN_SHOWN_MS = 2600;

const shown = (value: number) => value.toFixed(2);

function timeLeft(hours: number): string {
  const whole = Math.floor(hours);
  const minutes = Math.floor((hours - whole) * 60);
  return whole > 0 ? `${whole} h ${minutes} min` : `${minutes} min`;
}

async function readGym(signal?: AbortSignal): Promise<GymState | null> {
  const res = await fetch("/api/game/gym", { signal });
  return res.ok ? res.json() : null;
}

export function GymConsole({ pilot, initial, serverNow }: Props) {
  // One-minute ticks are plenty for a window of days.
  const now = useNow(serverNow, REFRESH_MS);
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState<Training | null>(null);
  const [gained, setGained] = useState<{ key: Training; by: number; id: number } | null>(null);
  const [move, setMove] = useState<StageMove | undefined>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const interval = setInterval(async () => {
      if (document.hidden) return;
      try {
        // A failed refresh keeps the last known state; the next tick retries.
        const fresh = await readGym(controller.signal);
        if (fresh && !controller.signal.aborted) setState(fresh);
      } catch (err) {
        if (!controller.signal.aborted) console.warn("[gym] energy refresh failed, will retry", err);
      }
    }, REFRESH_MS);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  // The gain is news for a moment, then the weekly total comes back.
  useEffect(() => {
    if (!gained) return;
    const timer = setTimeout(() => setGained(null), GAIN_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [gained]);

  async function train(program: Program) {
    if (busy) return;
    setBusy(program.key);
    setError(null);
    try {
      const res = await fetch("/api/game/gym", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ training: program.key }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Training did not start.");
        return;
      }
      const id = Date.now();
      setGained({ key: program.key, by: data.gainApplied, id });
      setMove({ name: program.move, id });
      const fresh = await readGym();
      if (fresh) setState(fresh);
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const { max } = state.energyBreakdown;
  const last = state.lastGymAt ? new Date(state.lastGymAt) : null;
  const nextStreak = nextGymStreak(state.gymStreak, last, new Date(now));
  const missed = missedGymDays(last, new Date(now));
  const bonus = 1 + nextStreak * GAME_CONSTANTS.GYM_STREAK_BONUS_PER_DAY;
  const week = useMemo(() => {
    const since = now - WEEK_DAYS * DAY_MS;
    return state.gymLogs
      .filter((log) => Date.parse(log.createdAt) >= since)
      .reduce<Record<string, number>>((sums, log) => ({ ...sums, [log.training]: (sums[log.training] ?? 0) + log.gain }), {});
  }, [state.gymLogs, now]);
  const cheapest = Math.min(...PROGRAMS.map((p) => GYM_TRAINING[p.key].cost));
  const isSpent = state.gymEnergy < cheapest;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
      <div className={styles.stage} style={pilotColour(pilot.slug)}>
        <div className={styles.live}>
          <PilotStage slug={pilot.slug} worn={pilot.worn} move={move} isTurnable>
            <PilotFigure slug={pilot.slug} sizes="(max-width: 1023px) 60vw, 380px" eager />
          </PilotStage>
        </div>
        <div className={styles.energy}>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-[14px] font-semibold">Energy</span>
            <span className="tabular-nums"><strong className="text-[24px]">{state.gymEnergy}</strong> of {max}</span>
          </p>
          <div className={styles.bar}><span style={{ transform: `scaleX(${max > 0 ? Math.min(1, state.gymEnergy / max) : 0})` }} /></div>
          <p className="mt-2 text-[14px] text-[#b2c2c6]">Full again in {timeLeft(state.hoursUntilReset)}</p>
        </div>
      </div>

      <div className="space-y-4">
        <Paper form="Form 12" subject="Training request">
          {isSpent ? (
            <div className="mb-2 flex items-start justify-between gap-4 border-b border-[rgb(var(--t-paper-edge))] pb-4">
              <div>
                <p className="text-[18px] font-semibold">You are out of energy for today.</p>
                <p className="mt-1 text-[14px]">Come back in {timeLeft(state.hoursUntilReset)}. Endurance training gives you more energy each day.</p>
              </div>
              <Stamp isGood={false}>Declined</Stamp>
            </div>
          ) : null}
          <ul className="-my-4 divide-y divide-[rgb(var(--t-paper-edge))]">
            {PROGRAMS.map((program) => {
              const { cost, gain } = GYM_TRAINING[program.key];
              const isShort = state.gymEnergy < cost;
              const isNew = gained?.key === program.key;
              const thisWeek = week[program.key] ?? 0;
              return (
                <li key={program.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto]">
                  <div className="min-w-0">
                    <h2 className="text-[18px] font-semibold">{program.name}</h2>
                    <p className="text-[14px] text-[rgb(var(--t-paper-faint))]">{program.does}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[20px] font-semibold tabular-nums">
                      <span key={isNew ? gained.id : "still"} className={isNew ? styles.bump : undefined}>{shown(state[program.stat])}</span>
                    </p>
                    <p className="text-[13px] tabular-nums text-[rgb(var(--t-paper-faint))]">
                      {isNew ? <span className="font-semibold text-[rgb(var(--t-stamp-good))]">{signed(gained.by)}</span> : thisWeek === 0 ? "None this week" : `${signed(thisWeek)} this week`}
                    </p>
                  </div>
                  <ActionButton
                    variant="primary"
                    className="col-span-2 sm:col-span-1 sm:w-44"
                    onClick={() => train(program)}
                    disabled={isShort}
                    loading={busy === program.key}
                    loadingLabel="Training"
                    aria-label={isShort ? `${program.name}: needs ${cost} energy, you have ${state.gymEnergy}` : `Train ${program.name} for ${cost} energy, ${signed(gain * bonus)}`}
                  >
                    {isShort ? `Needs ${cost} energy` : `Train for ${cost} energy`}
                  </ActionButton>
                </li>
              );
            })}
          </ul>
        </Paper>
        {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
        <p role="status" className="sr-only">{gained ? `${PROGRAMS.find((p) => p.key === gained.key)?.name} ${signed(gained.by)}` : ""}</p>

        <Streak days={state.gymStreak} bonus={bonus} missed={missed} next={nextStreak} isTrainedToday={last !== null && hktDayNumber(last) === hktDayNumber(new Date(now))} />
      </div>
    </div>
  );
}

const signed = (value: number) => `${value < 0 ? "\u2212" : "+"}${Math.abs(value).toFixed(2)}`;

interface StreakProps { days: number; bonus: number; missed: number; next: number; isTrainedToday: boolean }

/** One box for each day of streak, out of the most you can get. */
function Streak({ days, bonus, missed, next, isTrainedToday }: StreakProps) {
  return (
    <Panel>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-[18px] font-semibold text-ink">{days === 0 ? "No streak yet" : `${days} day streak`}</h2>
        {bonus > 1 ? <p className="text-[14px] text-ink-muted">Your next session counts {Math.round((bonus - 1) * 100)}% extra</p> : null}
      </div>
      <div aria-hidden="true" className={styles.days}>
        {Array.from({ length: LONGEST_STREAK }, (_, i) => <span key={i} data-done={i < days} />)}
      </div>
      <p className="mt-3 text-[14px] text-ink-muted">{streakNote({ days, missed, next, isTrainedToday })}</p>
    </Panel>
  );
}

function streakNote({ days, missed, next, isTrainedToday }: Omit<StreakProps, "bonus">): string {
  if (missed > 0 && days > 0) return `You were away for ${missed} ${missed === 1 ? "day" : "days"}, so your next session counts as day ${next}.`;
  if (days === 0) return isTrainedToday ? "Train again tomorrow to start one. Every day in a row makes training count for more." : "Train on two days in a row to start one.";
  return `A day off takes one day away. It never goes back to zero. Most you can get is ${LONGEST_STREAK} days.`;
}
