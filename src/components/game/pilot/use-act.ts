"use client";

import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from "react";
import type { Act, Theatre } from "./stage/theatre";

const SHARPEST = { phone: 1.6, desk: 2 };
/** Drawing starts a little before the picture scrolls into view. */
const NEAR = "160px";
/** A browser that keeps taking the graphics away keeps the still picture. */
const MOST_STARTS = 4;

interface Performer extends Act {
  resize: (width: number, height: number, ratio: number) => void;
  enter: () => void;
  leave: () => void;
  dispose: () => void;
}

export interface ActCalls { isStill: boolean; onShown: () => void; onFail: () => void }
type Make<T> = (canvas: HTMLCanvasElement, theatre: Theatre, calls: ActCalls) => Promise<T>;

interface LiveAct<T> {
  box: RefObject<HTMLDivElement>;
  canvas: RefObject<HTMLCanvasElement>;
  live: MutableRefObject<T | null>;
  /** True once the first live picture has been drawn. */
  isLive: boolean;
}

/** Puts something live on a canvas while it is near the screen. A new `castKey` starts it again. */
export function useAct<T extends Performer>(castKey: string, make: Make<T>): LiveAct<T> {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<T | null>(null);
  const maker = useRef(make);
  const [isLive, setIsLive] = useState(false);
  const [starts, setStarts] = useState(1);

  useEffect(() => { maker.current = make; });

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
      const house = await import("./stage/theatre").then(({ theatre }) => theatre());
      if (isGone) return;
      const act = await maker.current(target, house, {
        isStill: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onShown: () => { if (!isGone) setIsLive(true); },
        onFail: startOver,
      });
      try {
        await house.warm(act);
      } catch (error) {
        act.dispose();
        throw error;
      }
      if (isGone) {
        act.dispose();
        return;
      }
      live.current = act;
      fit();
      if (isSeen) act.enter();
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
  }, [castKey, starts]);

  return { box, canvas, live, isLive };
}
