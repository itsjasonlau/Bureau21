"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { outfitKey, readKey } from "@/components/game/pilot/pilot-stage";
import type { Duel } from "@/components/game/pilot/stage/duel";
import { useAct } from "@/components/game/pilot/use-act";
import { ActionButton } from "@/components/ui/action-button";
import { playFight } from "@/lib/fight/play";
import { condense, isTimeUp, lifeAfter, type FightReplay } from "@/lib/fight/replay";
import type { FightLife } from "@/lib/battle-engine";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./fight.module.css";

/** A slow connection still gets its fight, over the still pictures. */
const LONGEST_WAIT_MS = 1500;
const STILL = "(prefers-reduced-motion: reduce)";
/** Damage from here on is shown at full size. */
const HEAVY_BLOW = 24;
const HOLOGRAM = "#7fe9d8";

export interface FightSide { callsign: string; slug: string; worn: readonly WornItem[] }

interface FightStageProps {
  you: FightSide;
  rival: FightSide;
  isHologram?: boolean;
  /** The fight to show. Null while both pilots wait. */
  replay: FightReplay | null;
  /** True while the game is deciding the fight. */
  isCalling?: boolean;
  /** Called once when the verdict is on screen. */
  onDone?: () => void;
  /** The report, shown under the floor after the last blow. */
  children?: ReactNode;
}

/** Both pilots on one floor. Plays a finished fight blow by blow, then shows its report. */
export function FightStage({ you, rival, isHologram = false, replay, isCalling = false, onDone, children }: FightStageProps) {
  const [told, setTold] = useState<{ replay: FightReplay; blows: number; isOver: boolean } | null>(null);
  const [hasWaited, setHasWaited] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  const stop = useRef<() => void>(() => undefined);
  const keys = { you: outfitKey(you.worn), rival: outfitKey(rival.worn) };
  const { box, canvas, live, isLive } = useAct<Duel>(JSON.stringify([you.slug, keys.you, rival.slug, keys.rival, isHologram]), async (target, house, calls) => {
    const { Duel: Live } = await import("@/components/game/pilot/stage/duel");
    return new Live(target, house, { you: { slug: you.slug, outfit: readKey(keys.you) }, rival: { slug: rival.slug, outfit: readKey(keys.rival) }, isHologram, ...calls });
  });

  useEffect(() => { done.current = onDone; });

  const isPlaying = replay !== null && told?.replay === replay;
  const shown = isPlaying ? told.blows : 0;
  const isOver = isPlaying && told.isOver;
  const canStart = isLive || hasWaited;
  const blows = useMemo(() => condense(replay?.blows ?? []), [replay]);

  useEffect(() => {
    if (!replay && !isCalling) return;
    top.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia(STILL).matches ? "auto" : "smooth" });
    const timer = setTimeout(() => setHasWaited(true), LONGEST_WAIT_MS);
    return () => clearTimeout(timer);
  }, [replay, isCalling]);

  useEffect(() => {
    if (!replay || !canStart) return;
    stop.current = playFight({
      replay,
      blows,
      floor: () => live.current,
      isStill: window.matchMedia(STILL).matches,
      onBlow: (count) => setTold({ replay, blows: count, isOver: false }),
      onEnd: () => {
        setTold({ replay, blows: blows.length, isOver: true });
        done.current?.();
      },
    });
    return () => stop.current();
  }, [replay, blows, canStart, live]);

  // The pilots may load after the verdict, or load again when a phone took the graphics away.
  useEffect(() => {
    if (isLive && isOver && replay) live.current?.finish(replay.winner, isTimeUp(replay));
  }, [isLive, isOver, replay, live]);

  // The button that was pressed is gone by now, so the keyboard goes on from the fight.
  useEffect(() => {
    if ((replay || isCalling) && document.activeElement === document.body) top.current?.focus({ preventScroll: true });
  }, [replay, isCalling, isOver]);

  function skip() {
    if (!replay) return;
    stop.current();
    setTold({ replay, blows: blows.length, isOver: true });
    done.current?.();
  }

  const life = replay ? lifeAfter(replay, shown, blows) : null;
  const isKnockout = isOver && replay !== null && !isTimeUp(replay);
  const last = shown > 0 && !isOver ? blows[shown - 1] : undefined;
  return (
    <div ref={top} tabIndex={-1} className="scroll-mt-16 space-y-3 outline-none">
      <div className={styles.stage}>
        <div className={styles.lives}>
          <Life side={you} of={replay?.you} left={life?.you} />
          <Life side={rival} of={replay?.rival} left={life?.rival} colour={isHologram ? HOLOGRAM : undefined} />
        </div>
        <div ref={box} className={styles.floor} data-live={isLive}>
          <div className={styles.stills}>
            <PilotFigure slug={you.slug} sizes="(max-width: 480px) 45vw, 260px" decorative beaten={isKnockout && replay.winner === "rival"} />
            <PilotFigure slug={rival.slug} sizes="(max-width: 480px) 45vw, 260px" decorative mirrored beaten={isKnockout && replay.winner === "you"} />
          </div>
          <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />
        </div>
        {last ? (
          <span key={shown} aria-hidden="true" className={styles.pop} data-on={last.by === "you" ? "rival" : "you"} data-kind={last.kind} style={{ "--weight": Math.min(1, last.damage / HEAVY_BLOW) } as CSSProperties}>
            {last.kind === "dodge" ? "Dodged" : last.damage}
          </span>
        ) : null}
      </div>
      {isCalling ? <p className={styles.under}>Both pilots take the floor</p> : null}
      {replay && !isOver ? <div className={styles.under}><ActionButton size="sm" onClick={skip}>Skip to the result</ActionButton></div> : null}
      <div role="status">{isOver ? <div className={styles.report}>{children}</div> : null}</div>
    </div>
  );
}

function Life({ side, of, left, colour }: { side: FightSide; of?: FightLife; left?: number; colour?: string }) {
  const share = of && left !== undefined ? Math.max(0, left) / Math.max(1, of.max) : 1;
  return (
    <div className={styles.life} style={{ ...pilotColour(side.slug), ...(colour ? { "--pilot": colour } : {}), "--left": share } as CSSProperties}>
      <p className={styles.lifeTop}>
        <span className={styles.name}>{side.callsign}</span>
        {left !== undefined ? <span className={styles.number}>{left}</span> : null}
      </p>
      <div className={styles.bar}><span className={styles.lost} /><span className={styles.fill} /></div>
    </div>
  );
}
