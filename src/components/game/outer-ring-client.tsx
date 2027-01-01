"use client";

import { useRef, useState } from "react";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { pitEntryFee } from "@/lib/fight-pit";
import type { NpcFightResult } from "@/lib/npc-fight";
import { OUTER_RING_TARGETS, OUTER_RING_UNLOCK_LEVEL, outerRingPayout, type OuterRingTarget } from "@/lib/outer-ring";

const DIFFICULTY_CLASS: Record<OuterRingTarget["difficulty"], string> = {
  LEGENDARY: "bg-amber-900/60 text-amber-300 border-amber-700",
  EXTREME: "bg-red-900/60 text-red-300 border-red-700",
  HARD: "bg-orange-900/60 text-orange-300 border-orange-700",
};

interface Props {
  pilotLevel: number;
  pilotLf: number;
  pilotCredits: number;
  pilotMotivation: number;
  hasGodCard?: boolean;
}

export function OuterRingClient({ pilotLevel, pilotLf, pilotCredits, pilotMotivation, hasGodCard }: Props) {
  const [selectedBot, setSelectedBot] = useState<string | null>(null);
  const [fighting, setFighting] = useState(false);
  const [result, setResult] = useState<NpcFightResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lf, setLf] = useState(pilotLf);
  const [credits, setCredits] = useState(pilotCredits);
  const [motivation, setMotivation] = useState(pilotMotivation);
  const [level, setLevel] = useState(pilotLevel);
  const [log, setLog] = useState<{ id: number; text: string }[]>([]);
  const nextLogId = useRef(0);

  const entryFee = pitEntryFee(level);
  const blocked =
    lf < FIGHT_PIT_BALANCE.MIN_LIFE_FORCE ? "Life Force too low. Recover first."
    : motivation < FIGHT_PIT_BALANCE.MOTIVATION_COST ? `Need ${FIGHT_PIT_BALANCE.MOTIVATION_COST} motivation`
    : credits < entryFee ? `Need ${entryFee} credits`
    : null;

  const fight = async () => {
    if (!selectedBot || fighting) return;
    setError(null);
    setResult(null);
    setFighting(true);
    try {
      const res = await fetch("/api/game/outer-ring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetSlug: selectedBot }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const fightResult: NpcFightResult = data;
      setResult(fightResult);
      setLf(fightResult.lfRemaining);
      setCredits(fightResult.credits);
      setMotivation(fightResult.motivationLeft);
      setLevel(fightResult.level);
      const logId = nextLogId.current++;
      const summary = fightResult.won
        ? `+${fightResult.netCredits} cr / +${fightResult.xpReward} XP`
        : `defeat, ${fightResult.netCredits} cr`;
      setLog((prev) => [
        { id: logId, text: `${fightResult.won ? "✓" : "✗"} vs ${fightResult.opponent}: ${summary}` },
        ...prev,
      ].slice(0, 8));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Battle failed.");
    } finally {
      setFighting(false);
    }
  };

  if (!hasGodCard && level < OUTER_RING_UNLOCK_LEVEL) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-700 bg-[#0b0f14] p-8 text-center">
          <div className="mb-3 text-5xl">🔒</div>
          <h3 className="mb-2 font-[family-name:var(--font-orbitron)] text-xl font-bold text-slate-300">
            District Sealed
          </h3>
          <p className="text-sm text-slate-400">
            The Outer Ring is accessible at Level {OUTER_RING_UNLOCK_LEVEL}. You are Level {level}.
          </p>
          <div className="mt-4 h-2 w-64 mx-auto overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-red-600"
              style={{ width: `${Math.min(100, (level / OUTER_RING_UNLOCK_LEVEL) * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">{level} / {OUTER_RING_UNLOCK_LEVEL} levels</p>
        </div>
        <div className="rounded-xl border border-red-900/30 bg-red-900/5 p-4">
          <h3 className="mb-2 text-sm font-semibold text-red-400">What Awaits</h3>
          <ul className="space-y-1 text-xs text-slate-400">
            {OUTER_RING_TARGETS.map((target) => (
              <li key={target.slug} className="flex justify-between">
                <span>{target.name}</span>
                <span className="text-slate-400">Lv {target.levelReq}+</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pilot status */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0b0f14] p-4 text-center">
          <div className="text-xl font-bold text-amber-300">{credits.toLocaleString("en-US")}</div>
          <div className="text-xs text-slate-500 mt-1">Credits</div>
        </div>
        <div className="rounded-xl border border-rose-900/40 bg-rose-900/10 p-4 text-center">
          <div className="text-xl font-bold text-rose-400">{lf}</div>
          <div className="text-xs text-slate-500 mt-1">Life Force</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0b0f14] p-4 text-center">
          <div className="text-xl font-bold text-amber-300">{motivation}</div>
          <div className="text-xs text-slate-500 mt-1">Motivation</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0b0f14] p-4 text-center">
          <div className="text-xl font-bold text-cyan-300">{level}</div>
          <div className="text-xs text-slate-500 mt-1">Level</div>
        </div>
      </div>

      {/* Warning */}
      <div className="rounded-xl border border-red-900/50 bg-red-900/10 p-4">
        <div className="flex gap-3 items-start">
          <span className="text-2xl shrink-0">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-red-300">Extreme Danger Zone</p>
            <p className="text-xs text-slate-400 mt-1">
              Targets match your level or outrank you. Each fight costs {entryFee} credits and {FIGHT_PIT_BALANCE.MOTIVATION_COST} motivation.
              A win returns the credits and adds the purse. You keep any damage you take.
            </p>
          </div>
        </div>
      </div>

      {/* Target selection */}
      <div className="rounded-xl border border-red-900/30 bg-[#0f0808] p-6">
        <h2 className="mb-1 font-[family-name:var(--font-orbitron)] text-base font-bold text-red-400">
          Outer Ring Targets
        </h2>
        <p className="mb-5 text-xs text-slate-500">Select a target and engage. No withdrawal once committed.</p>

        <div className="space-y-3">
          {OUTER_RING_TARGETS.map((bot) => {
            const opponentLevel = level + bot.levelOffset;
            const payout = outerRingPayout(opponentLevel);
            const unlocked = hasGodCard || level >= bot.levelReq;
            return (
              <button
                key={bot.slug}
                onClick={() => unlocked && setSelectedBot(bot.slug)}
                disabled={!unlocked}
                className={`w-full rounded-xl border p-4 text-left transition-all ${
                  !unlocked
                    ? "border-slate-800 bg-slate-800/20 opacity-40 cursor-not-allowed"
                    : selectedBot === bot.slug
                    ? "border-red-600 bg-red-900/20"
                    : "border-slate-700 bg-[#0b0f14] hover:border-red-900"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm font-semibold text-slate-100">{bot.name}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${DIFFICULTY_CLASS[bot.difficulty]}`}>
                        {bot.difficulty}
                      </span>
                      {!unlocked && (
                        <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-400">
                          Lv {bot.levelReq}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">{bot.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-amber-300">+{payout.purse} cr</div>
                    <div className="text-xs text-violet-400">+{payout.winXp} XP</div>
                    <div className="text-xs text-slate-500 mt-0.5">Lv {opponentLevel}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Engage */}
      <div className="rounded-xl border border-slate-800 bg-[#0b0f14] p-5">
        <button
          onClick={fight}
          disabled={fighting || !selectedBot || blocked !== null}
          className="w-full rounded-lg bg-red-700 py-3 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-60 transition-colors"
        >
          {fighting ? "Engaging..." : blocked ?? "Engage Target"}
        </button>
      </div>

      {/* Battle result */}
      {result && (
        <div className={`rounded-xl border p-5 ${result.won ? "border-emerald-800/50 bg-emerald-900/10" : "border-red-800/50 bg-red-900/10"}`}>
          <div className={`mb-2 font-[family-name:var(--font-orbitron)] text-lg font-black ${result.won ? "text-emerald-300" : "text-red-400"}`}>
            {result.won ? "VICTORY" : "DEFEAT"}
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm mb-3">
            <div className="space-y-1">
              <div className="text-xs text-slate-500">XP Gained</div>
              <div className="font-bold text-violet-300">+{result.xpReward}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500">Credits</div>
              <div className="font-bold text-amber-300">{result.won ? "+" : ""}{result.netCredits}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500">Win Chance</div>
              <div className="font-bold text-slate-200">{result.winChance}%</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500">Life Force After</div>
              <div className={`font-bold ${result.lfRemaining < 10 ? "text-red-400" : "text-rose-300"}`}>
                {result.lfRemaining}
              </div>
            </div>
          </div>
          <details className="text-xs text-slate-500">
            <summary className="cursor-pointer hover:text-slate-300 transition-colors">Show battle log</summary>
            <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-slate-400 leading-relaxed border border-slate-800 rounded-lg p-3 bg-slate-900/60">
              {result.rounds.join("\n")}
            </pre>
          </details>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-900/40 bg-red-900/10 p-3 text-sm text-red-400">{error}</div>
      )}

      {/* History */}
      {log.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#0b0f14] p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-300">Recent Engagements</h3>
          <div className="space-y-1">
            {log.map((entry) => (
              <div key={entry.id} className="text-xs text-slate-500 font-mono">{entry.text}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
