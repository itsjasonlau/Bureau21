"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { OfflineReport } from "@/lib/hydroponics/engine";
import { cropDisplayName } from "@/lib/hydroponics/display";
import type { JournalEntry } from "@/lib/garden/journal";
import { formatWait } from "@/lib/garden/growth";
import { CropPicture } from "./crop-picture";
import { Act, money } from "./sheet";

const REFUSAL_MS = 5200;
const DISCOVERY_MS = 8000;
const HOUR_MS = 3_600_000;
const FOOT = "absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex justify-center px-3";

/** The first thing on screen: a still of the garden that the live one replaces. */
export function Poster({ isGone }: { isGone: boolean }) {
  return (
    <picture className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${isGone ? "opacity-0" : "opacity-100"}`}>
      <source media="(max-aspect-ratio: 9/10)" srcSet="/game/world/garden/poster-tall.webp" />
      <img src="/game/world/garden/poster-wide.webp" alt="" fetchPriority="high" className="h-full w-full object-cover" />
    </picture>
  );
}

export function Hint({ text }: { text: string }) {
  return <div className={`${FOOT} pointer-events-none`}><p role="status" className="garden-rise rounded-full bg-[#fdf6e6] px-5 py-3 text-base font-bold text-[#1f3b33] shadow-[0_10px_30px_rgba(4,20,24,0.4)]">{text}</p></div>;
}

export function SeedInHand({ name, cropId, pictures, onDrop }: { name: string; cropId: string; pictures: Readonly<Record<string, string>>; onDrop: () => void }) {
  return (
    <div className={`${FOOT} pointer-events-none`}>
      <div className="garden-rise pointer-events-auto flex items-center gap-3 rounded-full bg-[#fdf6e6] py-1.5 pl-3 pr-1.5 text-[#1f3b33] shadow-[0_10px_30px_rgba(4,20,24,0.4)]">
        <CropPicture cropId={cropId} pictures={pictures} size={40} />
        <p className="text-sm"><strong>{name}</strong> in hand. Tap or sweep empty beds.</p>
        <Act quiet onClick={onDrop}>Done</Act>
      </div>
    </div>
  );
}

function Card({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className={`${FOOT} pointer-events-none`}>
      <section role="status" aria-label={label} className="garden-rise pointer-events-auto w-full max-w-md rounded-[22px] bg-[#fdf6e6] p-4 text-[#1f3b33] shadow-[0_14px_40px_rgba(4,20,24,0.45)]">{children}</section>
    </div>
  );
}

export function Discovery({ entry, onRead, onClose }: { entry: JournalEntry; onRead: () => void; onClose: () => void }) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const id = setTimeout(() => close.current(), DISCOVERY_MS);
    return () => clearTimeout(id);
  }, [entry]);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[4.5rem] z-20 flex justify-center px-3 md:top-5">
      <button type="button" onClick={onRead} className="garden-rise pointer-events-auto flex min-h-11 items-center gap-3 rounded-full bg-[#fdf6e6] py-1.5 pl-2 pr-4 text-left text-[#1f3b33] shadow-[0_10px_30px_rgba(4,20,24,0.4)] transition-transform hover:-translate-y-0.5 active:scale-95 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd27a]">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1e6b52] text-white" aria-hidden="true">
          <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M10 5C8 3.6 5.4 3.4 2.5 4v11c2.900-.6 5.500-.4 7.500 1 2-1.400 4.600-1.600 7.500-1V4C14.600 3.400 12 3.600 10 5zM10 5v11" /></svg>
        </span>
        <span><span className="block text-xs text-[#4b665b]">New page in your notebook</span><span className="block text-sm font-bold leading-tight">{entry.title}</span></span>
      </button>
    </div>
  );
}

export function AwayNote({ report, onClose }: { report: OfflineReport; onClose: () => void }) {
  const crops = Object.entries(report.cropsSummary);
  const hasNews = crops.length > 0 || report.wagesDeducted > 0 || report.restingStaff.length > 0;
  useEffect(() => { if (!hasNews) onClose(); }, [hasNews, onClose]);
  if (!hasNews) return null;
  return (
    <Card label="While you were away">
      <p className="text-lg font-bold">While you were away for {formatWait(report.elapsedHours * HOUR_MS)}</p>
      {report.ripeWaiting > 0 && <p className="mt-1 text-sm">{report.ripeWaiting === 1 ? "One bed is" : `${report.ripeWaiting} beds are`} ripe and waiting for you.</p>}
      {crops.length > 0 && <p className="mt-1 text-sm">Your robots picked {crops.map(([id, n]) => `${money(n)} ${cropDisplayName(id)}`).join(", ")}.{report.autoReplants > 0 ? ` ${report.autoReplants} beds were planted again.` : ""}</p>}
      {report.wagesDeducted > 0 && <p className="mt-1 text-sm">Robots were paid {money(report.wagesDeducted)} {report.wagesDeducted === 1 ? "credit" : "credits"}.</p>}
      {report.restingStaff.length > 0 && <p className="mt-1 text-sm">{report.restingStaff.join(", ")} took a rest, because there was not enough to pay them. You owe nothing.</p>}
      <div className="mt-3"><Act onClick={onClose}>Good</Act></div>
    </Card>
  );
}

export function Refusal({ refusal, isWaiting, onDone }: { refusal: { id: number; text: string } | null; isWaiting: boolean; onDone: () => void }) {
  useEffect(() => {
    if (!refusal) return;
    const id = setTimeout(onDone, REFUSAL_MS);
    return () => clearTimeout(id);
  }, [refusal, onDone]);
  return (
    <div aria-live="assertive" className="pointer-events-none absolute inset-x-0 top-20 z-40 flex justify-center px-4">
      {refusal && <p key={refusal.id} className="garden-rise max-w-md rounded-2xl bg-[#7c2417] px-5 py-3 text-sm font-semibold text-[#fff3e6] shadow-[0_10px_30px_rgba(4,20,24,0.4)]">{refusal.text}</p>}
      {!refusal && isWaiting && <p className="rounded-2xl bg-[#0d2f33] px-5 py-3 text-sm font-semibold">The station is catching up. Your work is in line.</p>}
    </div>
  );
}
