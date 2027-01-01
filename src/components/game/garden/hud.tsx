"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { getCurrentSeason, getSeasonTimeRemaining } from "@/lib/hydroponics/engine";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { formatWait } from "@/lib/garden/growth";
import { money } from "./sheet";
import { HOME_FOCUS } from "./use-return-focus";

const CHIP = "pointer-events-auto flex h-11 items-center gap-2 rounded-full bg-[#0d2f33]/75 px-4 text-sm font-semibold text-[#f6f1e2] transition-colors";
const PRESS = "hover:bg-[#14464a] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd27a]";

/** Counts to its new value and gives a small hop each time it goes up. */
function Ticker({ value }: { value: number }) {
  const node = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const el = node.current;
    if (!el) return;
    const from = shown.current;
    if (from === value) { el.textContent = money(value); return; }
    const begin = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - begin) / 450);
      shown.current = Math.round(from + (value - from) * k);
      el.textContent = money(shown.current);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    if (value > from && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.animate([{ transform: "scale(1)" }, { transform: "scale(1.28)" }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
    }
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={node} className="inline-block tabular-nums">{money(value)}</span>;
}

interface HudProps {
  state: HydroponicsGameState;
  credits: number;
  stored: number;
  now: number;
  hasSound: boolean;
  onSound: () => void;
  onBeds: () => void;
  onStore: () => void;
  onOverview: () => void;
  isPlain: boolean;
}

export function Hud({ state, credits, stored, now, hasSound, onSound, onBeds, onStore, onOverview, isPlain }: HudProps) {
  const season = getCurrentSeason(state.seasonEpoch, now);
  const hasSunlit = state.properties.some((p) => p.plots.some((q) => q.plotType === "outdoor"));
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:p-5">
      <div className="flex flex-wrap gap-1.5 md:gap-2">
        <Link href="/lobby" aria-label="Back to the Bridge" className={`${CHIP} ${PRESS} min-w-11 justify-center !px-3`}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12.5 4L6 10l6.5 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link>
        <p className={CHIP}><span className="h-3 w-3 rounded-full bg-[#ffc94d] shadow-[inset_0_0_0_2px_#c98a17]" aria-hidden="true" /><Ticker value={credits} /><span className="sr-only">credits</span></p>
        {state.totalHarvests > 0 && (
          <button type="button" onClick={onStore} title="Open the store" className={`${CHIP} ${PRESS}`} id="garden-store-count"><CrateIcon /><Ticker value={stored} /><span className="sr-only">in the store. Open the store</span></button>
        )}
      </div>
      {/* A new player sees no menu, but the keyboard can still reach every bed. */}
      {isPlain && <button type="button" {...HOME_FOCUS} onClick={onBeds} className="pointer-events-auto sr-only focus-visible:not-sr-only focus-visible:!flex focus-visible:h-11 focus-visible:items-center focus-visible:rounded-full focus-visible:bg-[#ffd27a] focus-visible:px-4 focus-visible:text-sm focus-visible:font-bold focus-visible:text-[#3a2a06]">List of all beds</button>}
      {!isPlain && (
        <div className="flex flex-col gap-1.5 md:flex-row md:gap-2">
          {hasSunlit && <p className={`${CHIP} hidden sm:flex`} title={`Changes in ${formatWait(getSeasonTimeRemaining(state.seasonEpoch, now))}`}>{season.name}<span className="font-normal text-[#bcd6cb]">{formatWait(getSeasonTimeRemaining(state.seasonEpoch, now))}</span></p>}
          <IconChip label={hasSound ? "Turn sound off" : "Turn sound on"} onClick={onSound}>
            <path d="M3 8v4h3l4 3.5v-11L6 8z" fill="currentColor" />
            {hasSound ? <path d="M13 7.2a4 4 0 010 5.6M15.2 5a7 7 0 010 10" /> : <path d="M13 8l4 4M17 8l-4 4" />}
          </IconChip>
          {state.properties.length > 1 && <IconChip label="See the whole garden" onClick={onOverview}><path d="M3 7V3h4M17 7V3h-4M3 13v4h4M17 13v4h-4" /></IconChip>}
          <IconChip isHome label="List of all beds" onClick={onBeds}><path d="M7 5h10M7 10h10M7 15h10M3.2 5h.1M3.2 10h.1M3.2 15h.1" /></IconChip>
        </div>
      )}
    </header>
  );
}

function CrateIcon() {
  return <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="#ffc94d" strokeWidth="2" strokeLinejoin="round"><path d="M3 7l7-4 7 4v7l-7 3.5L3 14zM3 7l7 3.5L17 7M10 10.5v7" /></svg>;
}

function IconChip({ label, onClick, children, isHome }: { label: string; onClick: () => void; children: ReactNode; isHome?: boolean }) {
  return (
    <button type="button" {...(isHome ? HOME_FOCUS : {})} onClick={onClick} aria-label={label} title={label} className={`${CHIP} ${PRESS} !w-11 justify-center !px-0`}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
    </button>
  );
}
