"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { Panel } from "@/components/ui/panel";

interface PilotPreview {
  callsign: string;
  level: number;
  xp: number;
  kills: number;
  sector: string;
  characterSlug: string;
  bounty: number;
  isOnline: boolean;
}

interface PilotHoverCardProps {
  userId: string;
  children: ReactNode;
  className?: string;
}

const CACHE_TTL_MS = 30_000;
const OPEN_DELAY_MS = 300;
const CLOSE_DELAY_MS = 200;
const CARD_HEIGHT = 200;

/** Repeated hovers reuse the last answer. */
const cache = new Map<string, { data: PilotPreview; loadedAt: number }>();

async function loadPreview(userId: string): Promise<PilotPreview> {
  const cached = cache.get(userId);
  if (cached && Date.now() - cached.loadedAt < CACHE_TTL_MS) return cached.data;
  const res = await fetch(`/api/game/pilot-preview?userId=${encodeURIComponent(userId)}`);
  if (!res.ok) throw new Error(`pilot preview failed: ${res.status}`);
  const data = (await res.json()) as PilotPreview;
  cache.set(userId, { data, loadedAt: Date.now() });
  return data;
}

/** A link to a pilot's profile, with a short card for a mouse that rests on it. */
export function PilotHoverCard({ userId, children, className }: PilotHoverCardProps) {
  const [preview, setPreview] = useState<PilotPreview | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isAbove, setIsAbove] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function open() {
    const bottom = linkRef.current?.getBoundingClientRect().bottom ?? 0;
    setIsAbove(bottom + CARD_HEIGHT > window.innerHeight);
    setIsOpen(true);
    setHasFailed(false);
    loadPreview(userId).then(setPreview).catch(() => setHasFailed(true));
  }

  function after(delayMs: number, run: () => void) {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(run, delayMs);
  }

  return (
    <span className="relative inline-block" onMouseEnter={() => after(OPEN_DELAY_MS, open)} onMouseLeave={() => after(CLOSE_DELAY_MS, () => setIsOpen(false))}>
      <Link ref={linkRef} href={`/pilot/${userId}`} className={className} onClick={(event) => event.stopPropagation()}>
        {children}
      </Link>
      {isOpen ? (
        <Panel as="div" variant="raised" padding="sm" className={`absolute right-0 z-50 w-64 ${isAbove ? "bottom-full" : "top-full"}`}>
          {preview ? <PreviewBody preview={preview} /> : (
            <p className="py-2 text-[14px] text-ink-muted">{hasFailed ? "This pilot did not load." : "Loading"}</p>
          )}
        </Panel>
      ) : null}
    </span>
  );
}

function PreviewBody({ preview }: { preview: PilotPreview }) {
  const facts = [
    `${preview.xp.toLocaleString("en-US")} XP`,
    `${preview.kills.toLocaleString("en-US")} ${preview.kills === 1 ? "kill" : "kills"}`,
    ...(preview.bounty > 0 ? [`${preview.bounty.toLocaleString("en-US")} credit bounty`] : []),
  ];
  return (
    <div className="flex items-start gap-3 text-[14px] text-ink-muted">
      <PilotAvatar slug={preview.characterSlug} size={56} decorative />
      <div className="min-w-0">
        <p className="text-[16px] font-semibold text-ink [overflow-wrap:anywhere]">{preview.callsign}</p>
        <p>Level {preview.level}, in {preview.sector}</p>
        <p className="tabular-nums">{facts.join(", ")}</p>
        {preview.isOnline ? <p className="font-semibold text-success">Online now</p> : null}
      </div>
    </div>
  );
}
