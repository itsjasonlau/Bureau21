"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { outfitOf } from "@/lib/wardrobe/outfit";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./pilot-stage.module.css";
import type { LivePilot } from "./stage/live-pilot";

const SHARPEST = { phone: 1.6, desk: 2 };
/** One sweep across the picture turns the pilot once around. */
const KEY_STEP = Math.PI / 8;
/** Drawing starts a little before the pilot scrolls into view. */
const NEAR = "160px";
/** A browser that keeps taking the graphics away keeps the picture. */
const MOST_STARTS = 4;
const FULL_TURN = Math.PI * 2;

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
  className?: string;
}

const outfitKey = (worn: readonly WornItem[]) => JSON.stringify(worn.filter((i) => i.equipped).map(({ name, type }) => [name, type]));

const readKey = (key: string) => outfitOf((JSON.parse(key) as [string, string][]).map(([name, type]) => ({ name, type, equipped: true })));

/** The animated pilot in the gear it has equipped. Fills its parent, which must have a size and a position. */
export function PilotStage({ slug, worn, children, isTurnable = false, isMirrored = false, isCheering = false, className }: PilotStageProps) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<LivePilot | null>(null);
  const held = useRef<number | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [starts, setStarts] = useState(1);
  const key = outfitKey(worn);
  const latest = useRef(key);

  useEffect(() => {
    const [parent, node] = [box.current, canvas.current];
    if (!parent || !node) return;
    let isGone = false;
    let isSeen = false;
    let isAsked = false;
    const ratio = Math.min(window.devicePixelRatio || 1, window.matchMedia("(pointer: coarse)").matches ? SHARPEST.phone : SHARPEST.desk);
    const fit = () => { if (parent.clientWidth > 0) live.current?.resize(parent.clientWidth, parent.clientHeight, ratio); };
    const giveUp = () => { if (!isGone) setIsLive(false); };
    // The browser took the graphics away, as phones do in the background. Start over with a fresh stage.
    const startOver = () => {
      giveUp();
      if (!isGone) setStarts((count) => Math.min(count + 1, MOST_STARTS));
    };

    async function open(target: HTMLCanvasElement) {
      const [{ theatre }, { LivePilot: Live }] = await Promise.all([import("./stage/theatre"), import("./stage/live-pilot")]);
      const house = await theatre();
      if (isGone) return;
      const shown = latest.current;
      live.current = new Live(target, house, {
        slug, isMirrored, outfit: readKey(shown),
        isStill: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onShown: () => { if (!isGone) setIsLive(true); },
        onFail: startOver,
      });
      fit();
      if (isSeen) live.current.enter();
    }

    const sizes = new ResizeObserver(fit);
    sizes.observe(parent);
    const sight = new IntersectionObserver(([entry]) => {
      isSeen = entry.isIntersecting;
      if (isSeen && !isAsked) {
        isAsked = true;
        open(node).catch((error: unknown) => {
          console.error("[pilot] 3D is not available, keeping the picture", error);
          giveUp();
        });
      }
      if (isSeen) live.current?.enter();
      else live.current?.leave();
    }, { rootMargin: NEAR });
    sight.observe(parent);
    return () => {
      isGone = true;
      sizes.disconnect();
      sight.disconnect();
      live.current?.dispose();
      live.current = null;
      setIsLive(false);
    };
  }, [slug, isMirrored, starts]);

  useEffect(() => {
    if (latest.current === key) return;
    const had = new Set((JSON.parse(latest.current) as [string, string][]).map(([name]) => name));
    const hasNew = (JSON.parse(key) as [string, string][]).some(([name]) => !had.has(name));
    latest.current = key;
    live.current?.wear(readKey(key), hasNew);
  }, [key]);

  useEffect(() => { if (isLive && isCheering) live.current?.cheer(); }, [isLive, isCheering]);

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
