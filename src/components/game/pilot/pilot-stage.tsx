"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { outfitOf } from "@/lib/wardrobe/outfit";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./pilot-stage.module.css";
import type { LivePilot } from "./stage/live-pilot";
import { useAct } from "./use-act";

/** One sweep across the picture turns the pilot once around. */
const KEY_STEP = Math.PI / 8;
const FULL_TURN = Math.PI * 2;

/** One thing the pilot does on request. A new id does it again. */
export interface StageMove { name: "fight-punch" | "fight-dodge" | "admire" | "cheer"; id: number }

interface PilotStageProps {
  slug: string;
  /** What the pilot has on. Only equipped items show. */
  worn: readonly WornItem[];
  /** The picture shown until the live pilot is ready, and where 3D is not available. */
  children: ReactNode;
  /** Lets the player turn the pilot by dragging or with the arrow keys. */
  isTurnable?: boolean;
  isMirrored?: boolean;
  /** Jumps for joy once, as after a won fight. */
  isCheering?: boolean;
  move?: StageMove;
  className?: string;
}

export const outfitKey = (worn: readonly WornItem[]) => JSON.stringify(worn.filter((i) => i.equipped).map(({ name, type }) => [name, type]));

export const readKey = (key: string) => outfitOf((JSON.parse(key) as [string, string][]).map(([name, type]) => ({ name, type, equipped: true })));

/** The animated pilot in the gear it has equipped. Fills its parent, which must have a size and a position. */
export function PilotStage({ slug, worn, children, isTurnable = false, isMirrored = false, isCheering = false, move, className }: PilotStageProps) {
  const held = useRef<number | null>(null);
  const key = outfitKey(worn);
  const latest = useRef(key);
  const { box, canvas, live, isLive } = useAct<LivePilot>(`${slug} ${isMirrored}`, async (target, house, calls) => {
    const { LivePilot: Live } = await import("./stage/live-pilot");
    return new Live(target, house, { slug, isMirrored, outfit: readKey(latest.current), ...calls });
  });

  useEffect(() => {
    if (latest.current === key) return;
    const had = new Set((JSON.parse(latest.current) as [string, string][]).map(([name]) => name));
    const hasNew = (JSON.parse(key) as [string, string][]).some(([name]) => !had.has(name));
    latest.current = key;
    live.current?.wear(readKey(key), hasNew);
  }, [key, live]);

  useEffect(() => { if (isLive && isCheering) live.current?.cheer(); }, [isLive, isCheering, live]);

  useEffect(() => { if (move) live.current?.perform(move.name); }, [move, live]);

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (held.current === null) return;
    live.current?.turn(((event.clientX - held.current) / event.currentTarget.clientWidth) * FULL_TURN);
    held.current = event.clientX;
  }

  function step(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    live.current?.turn(event.key === "ArrowRight" ? KEY_STEP : -KEY_STEP);
  }

  const handlers = isTurnable && isLive
    ? {
        role: "group",
        tabIndex: 0,
        "aria-label": "Pilot. Turn with the left and right arrow keys.",
        onKeyDown: step,
        onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
          held.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        },
        onPointerMove: drag,
        onPointerUp: () => { held.current = null; },
        onPointerCancel: () => { held.current = null; },
      }
    : {};

  return (
    <div ref={box} className={cx(styles.box, isTurnable && styles.turnable, className)} data-live={isLive} {...handlers}>
      <div className={styles.picture}>{children}</div>
      <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />
    </div>
  );
}
