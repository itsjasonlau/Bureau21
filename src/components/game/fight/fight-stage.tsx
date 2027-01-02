"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { outfitKey, readKey } from "@/components/game/pilot/pilot-stage";
import type { Duel } from "@/components/game/pilot/stage/duel";
import { useAct } from "@/components/game/pilot/use-act";
import { ActionButton } from "@/components/ui/action-button";
import { beatMs, blowTiming, condense, lifeAfter, type FightReplay } from "@/lib/fight/replay";
import type { FightLife } from "@/lib/battle-engine";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./fight.module.css";

/** The last blow gets a moment before the verdict. */
const VERDICT_MS = 550;
/** A slow connection still gets its fight, over the still pictures. */
const LONGEST_WAIT_MS = 1500;
const FIRST_BLOW_MS = 260;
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
  const timer = useRef<ReturnType<typeof setTimeout>>();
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
    top.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const timer = setTimeout(() => setHasWaited(true), LONGEST_WAIT_MS);
    return () => clearTimeout(timer);
  }, [replay, isCalling]);

  // One timer runs the whole fight, so a slow page cannot start two blows at once.
  useEffect(() => {
    if (!replay || !canStart) return;
    const act = live.current;
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const beat = beatMs(blows.length);
    const { landsMs } = blowTiming(beat);
    const wait = (run: () => void, ms: number) => { timer.current = setTimeout(run, ms); };
    const end = () => {
      setTold({ replay, blows: blows.length, isOver: true });
      done.current?.();
    };
    const next = (index: number) => {
      const blow = blows[index];
      if (!blow) {
        act?.finish(replay.winner);
        wait(end, VERDICT_MS);
        return;
      }
      act?.strike(blow.by, blow.kind, beat);
      wait(() => {
        setTold({ replay, blows: index + 1, isOver: false });
        wait(() => next(index + 1), beat - landsMs);
      }, landsMs);
    };
    act?.reset();
    if (isStill) {
      act?.finish(replay.winner);
      wait(end, 0);
    } else wait(() => next(0), FIRST_BLOW_MS);
    return () => clearTimeout(timer.current);
  }, [replay, blows, canStart, live]);

  function skip() {
    if (!replay) return;
    clearTimeout(timer.current);
    live.current?.finish(replay.winner);
    setTold({ replay, blows: blows.length, isOver: true });
    done.current?.();
  }

  const life = replay ? lifeAfter(replay, shown, blows) : null;
  const last = shown > 0 && !isOver ? blows[shown - 1] : undefined;
  return (
    <div ref={top} className="scroll-mt-16 space-y-3">
      <div className={styles.stage}>
        <div className={styles.lives}>
          <Life side={you} of={replay?.you} left={life?.you} />
          <Life side={rival} of={replay?.rival} left={life?.rival} colour={isHologram ? HOLOGRAM : undefined} />
        </div>
        <div ref={box} className={styles.floor} data-live={isLive}>
          <div className={styles.stills}>
            <PilotFigure slug={you.slug} sizes="(max-width: 480px) 45vw, 260px" decorative beaten={isOver && replay?.winner === "rival"} />
            <PilotFigure slug={rival.slug} sizes="(max-width: 480px) 45vw, 260px" decorative mirrored beaten={isOver && replay?.winner === "you"} />
          </div>
          <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />
        </div>
        {last ? (
          <span key={shown} aria-hidden="true" className={styles.pop} data-on={last.by === "you" ? "rival" : "you"} data-kind={last.kind}>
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
