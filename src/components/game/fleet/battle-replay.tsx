"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReplayStage, type StageShape } from "@/components/game/fleet/replay-stage";
import { ReplayTimeline } from "@/components/game/fleet/replay-timeline";
import { ActionButton } from "@/components/ui/action-button";
import { formatTons } from "@/lib/fleet-view/format";
import { buildReplay, REPLAY_TOTAL_MS, roundsOver, tonsAfter } from "@/lib/fleet-view/replay";
import type { ReportSummary, SideSummary } from "@/lib/fleet-view/report";

const WIDE_STAGE = "(min-width: 640px)";
const TICK_MS = 60;

interface TonsLeftProps {
  side: SideSummary;
  label: string;
  rounds: number;
  scale: number;
  isEnemy?: boolean;
}

function TonsLeft({ side, label, rounds, scale, isEnemy }: TonsLeftProps) {
  const tons = tonsAfter(side, rounds);
  const origin = isEnemy ? "origin-right" : "origin-left";
  return (
    <div className={`min-w-0 ${isEnemy ? "text-right" : ""}`}>
      <p className="break-words text-[13px] font-semibold text-ink">{label}</p>
      <div aria-hidden="true" className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className={`absolute inset-0 bg-danger/60 ${origin}`} style={{ transform: `scaleX(${side.tonsBefore / scale})` }} />
        <div
          className={`absolute inset-0 transition-transform duration-500 motion-reduce:transition-none ${origin} ${isEnemy ? "bg-warning" : "bg-accent"}`}
          style={{ transform: `scaleX(${tons / scale})` }}
        />
      </div>
      <p className="mt-1 text-[13px] tabular-nums text-ink-muted">{formatTons(tons)}</p>
    </div>
  );
}

/** Runs the replay clock: holds it while hidden or scrolled away, and reports rounds and the end. */
function useReplay(timeline: ReplayTimeline, roundAt: (ms: number) => number, startOver: boolean) {
  const frame = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(() => roundAt(startOver ? REPLAY_TOTAL_MS : 0));
  const [over, setOver] = useState(startOver);

  useEffect(() => {
    if (over) {
      timeline.seek(REPLAY_TOTAL_MS);
      return;
    }
    let isOnScreen = true;
    const sync = () => (isOnScreen && document.visibilityState === "visible" ? timeline.play() : timeline.pause());
    const observer = new IntersectionObserver(([entry]) => {
      isOnScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(frame.current!);
    document.addEventListener("visibilitychange", sync);
    const ticker = setInterval(() => {
      const now = timeline.now();
      setRound(roundAt(now));
      if (now >= REPLAY_TOTAL_MS) setOver(true);
    }, TICK_MS);
    sync();
    return () => {
      clearInterval(ticker);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      timeline.pause();
    };
  }, [timeline, over, roundAt]);

  const skip = () => {
    setRound(roundAt(REPLAY_TOTAL_MS));
    setOver(true);
  };
  const restart = () => {
    timeline.seek(0);
    setRound(0);
    setOver(false);
  };
  return { frame, round, over, skip, restart };
}

interface BattleReplayProps {
  summary: ReportSummary;
  enemyName: string;
  /** Shows the last moment at once and never moves. */
  isStill: boolean;
  onOver: (isOver: boolean) => void;
}

/** The fight, played from the report's rounds and losses. */
export function BattleReplay({ summary, enemyName, isStill, onOver }: BattleReplayProps) {
  const [timeline] = useState(() => new ReplayTimeline(REPLAY_TOTAL_MS));
  const [shape] = useState<StageShape>(() => (window.matchMedia(WIDE_STAGE).matches ? "wide" : "tall"));
  const script = useMemo(() => buildReplay(summary), [summary]);
  const roundAt = useCallback((ms: number) => roundsOver(script, ms), [script]);
  const { frame, round, over, skip, restart } = useReplay(timeline, roundAt, isStill);
  const scale = Math.max(summary.you.tonsBefore, summary.them.tonsBefore);

  useEffect(() => onOver(over), [over, onOver]);

  return (
    <div ref={frame} className="fleet-space">
      <ReplayStage script={script} shape={shape} winner={summary.won ? "you" : "them"} round={round} timeline={timeline} />
      {over ? null : (
        <div className="grid grid-cols-2 gap-6 px-4 pt-3 sm:px-6">
          <TonsLeft side={summary.you} label="You" rounds={round} scale={scale} />
          <TonsLeft side={summary.them} label={enemyName} rounds={round} scale={scale} isEnemy />
        </div>
      )}
      <div className="flex min-h-[60px] items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <p className="text-[12px] leading-snug text-ink-muted">
          {script.drawsEveryShip ? "Every ship is shown." : "Not every ship is drawn. The tons are exact."}
        </p>
        {isStill ? null : (
          <ActionButton size="sm" className="shrink-0" onClick={over ? restart : skip}>
            {over ? "Watch again" : "Skip to result"}
          </ActionButton>
        )}
      </div>
    </div>
  );
}
