"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { pictureSrc } from "@/lib/wardrobe/picture";
import type { GearItem } from "@/lib/wardrobe/try-on";

/** Violet text for God Card details; the light theme gets a darker shade so it stays readable on white. */
const VIOLET_TEXT = "text-purple-300 [[data-theme=light]_&]:text-purple-700";
const VIOLET_DIM = "text-purple-400 [[data-theme=light]_&]:text-purple-600";

const SPECIAL_ITEM_INFO: Record<string, { description: string }> = {
  "Centurion Venture Card": {
    description: "An exclusive black-and-gold membership card granting access to the Bureau Bank's private Wealth Management suite. Issued to select pilots of distinguished financial standing. This card is non-transferable and bound to the holder's identity.",
  },
  "God Card": {
    description: "A mythic obsidian card pulsing with unstable energy. Bypasses all level and stat requirements for equipment and grants unrestricted access to every sector and facility aboard the station. Rumored to be forged in the core of a collapsed star.",
  },
  "Nexus Limitless Yield": {
    description: "A radiant crystalline data-shard humming with quantum resonance. Removes the maximum SVN cap on all Wealth Management investments, allowing unlimited position sizes. Issued by the Bureau's inner council.",
  },
  "Ring Of Power": {
    description: "A single band of dark metal etched with shifting glyphs. The holder may equip any weapon, armor, or ship regardless of level, clearance, or stat requirements. There is only one.",
  },
};

/**
 * The physical card illustration. It is an in-world object with its own dark
 * finish, so its colours are fixed rather than theme tokens.
 */
function CardVisual({
  item,
  isGodCard,
  pilotCallsign,
  maskedId,
}: {
  item: GearItem;
  isGodCard: boolean;
  pilotCallsign?: string;
  maskedId: string;
}) {
  const hue = isGodCard ? "168,85,247" : "234,179,8";
  return (
    <div
      className={`relative h-44 w-72 overflow-hidden rounded-panel border-2 ${isGodCard ? "border-purple-600/50" : "border-yellow-600/50"} shadow-xl`}
      style={{ background: isGodCard ? "linear-gradient(135deg, #0c0010 0%, #1a0828 30%, #0c0010 60%, #1a0828 100%)" : "linear-gradient(135deg, #0c0c0c 0%, #1a1508 30%, #0c0c0c 60%, #1a1508 100%)" }}
    >
      {/* Accent lines */}
      <div className="absolute inset-0 opacity-20" style={{ background: `repeating-linear-gradient(45deg, transparent, transparent 20px, rgba(${hue},0.1) 20px, rgba(${hue},0.1) 21px)` }} />
      {/* Top bar */}
      <div className={`absolute left-0 right-0 top-0 flex h-8 items-center px-4 ${isGodCard ? "bg-gradient-to-r from-purple-700/30 via-purple-500/20 to-purple-700/30" : "bg-gradient-to-r from-yellow-700/30 via-yellow-500/20 to-yellow-700/30"}`}>
        <span className={`text-[10px] font-bold uppercase tracking-[0.3em] ${isGodCard ? "text-purple-400" : "text-yellow-400"}`}>{isGodCard ? "Bureau 21 · Mythic Access" : "Bureau 21 · Private Banking"}</span>
      </div>
      {/* Card content */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-4">
        <Image src={pictureSrc(item.name)} alt="" width={88} height={88} className="-mt-2 mb-1" />
        <div className={`text-[11px] font-bold uppercase tracking-[0.25em] ${isGodCard ? "text-purple-400" : "text-yellow-400"}`}>{item.name}</div>
      </div>
      {/* Bottom details */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 px-4 pb-2.5 pt-1">
        <div className="flex items-end justify-between">
          <div>
            <div className={`text-[10px] uppercase tracking-wider ${isGodCard ? "text-purple-400/80" : "text-yellow-500/80"}`}>Cardholder</div>
            <div className={`font-mono text-[11px] font-bold ${isGodCard ? "text-purple-300" : "text-yellow-300"}`}>{pilotCallsign ?? "Unknown"}</div>
          </div>
          <div className="text-right">
            <div className={`text-[10px] uppercase tracking-wider ${isGodCard ? "text-purple-400/80" : "text-yellow-500/80"}`}>Pilot ID</div>
            <div className={`font-mono text-[11px] ${isGodCard ? "text-purple-300/90" : "text-yellow-300/90"}`}>{maskedId}</div>
          </div>
        </div>
      </div>
      {/* Holographic sheen */}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${isGodCard ? "from-purple-500/5 via-transparent to-purple-500/5" : "from-yellow-500/5 via-transparent to-yellow-500/5"}`} />
    </div>
  );
}

/** The card itself, with the holder's name on it. */
export function SpecialItemOverlay({
  item,
  pilotCallsign,
  pilotId,
  onClose,
}: {
  item: GearItem;
  pilotCallsign?: string;
  pilotId?: string;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const info = SPECIAL_ITEM_INFO[item.name];
  const maskedId = pilotId ? pilotId.slice(0, 6) + "••••" + pilotId.slice(-4) : "Unknown";
  const isGodCard = item.name === "God Card";
  const glowColor = isGodCard ? "rgba(168,85,247,0.08)" : "rgba(234,179,8,0.08)";
  const glowColor2 = isGodCard ? "rgba(168,85,247,0.04)" : "rgba(234,179,8,0.04)";
  const stripGradient = isGodCard
    ? "from-transparent via-purple-500 to-transparent"
    : "from-transparent via-yellow-500 to-transparent";
  const accentText = isGodCard ? VIOLET_TEXT : "text-warning";
  const accentDim = isGodCard ? VIOLET_DIM : "text-warning";

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop/70 backdrop-blur-sm"
      onClick={(e) => {
        if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Item details"
        className={`relative mx-4 max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-panel border bg-surface-raised shadow-2xl ${isGodCard ? "border-purple-500/40" : "border-warning/40"}`}
        style={{ boxShadow: `0 0 80px ${glowColor}, 0 0 30px ${glowColor2}` }}
      >
        {/* Top glow strip */}
        <div className={`h-1 bg-gradient-to-r ${stripGradient}`} />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full border border-edge bg-surface-sunken text-sm text-ink-muted transition-colors hover:border-danger/60 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          ✕
        </button>

        <div className="p-6">
          {/* Card visual */}
          <div className="mb-5 flex justify-center">
            <CardVisual
              item={item}
              isGodCard={isGodCard}
              pilotCallsign={pilotCallsign}
              maskedId={maskedId}
            />
          </div>

          {/* Item info */}
          <div className="mb-4 text-center">
            <h3 className={`font-display text-lg font-black uppercase tracking-wide ${accentText}`}>
              {item.name}
            </h3>
            <p className={`mt-0.5 text-[11px] uppercase tracking-[0.2em] ${accentDim}`}>
              One of a kind
            </p>
          </div>

          <p className="mb-4 text-center text-sm leading-relaxed text-ink-muted">
            {info?.description ?? "A unique item."}
          </p>

          {/* Cardholder details */}
          <div className={`space-y-2 rounded-control border p-4 ${isGodCard ? "border-purple-500/30 bg-purple-500/10" : "border-warning/30 bg-warning/10"}`}>
            <div className={`mb-2 text-center text-[11px] font-semibold uppercase tracking-[0.15em] ${accentDim}`}>Cardholder Information</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center">
                <div className="text-[11px] uppercase tracking-wider text-ink-faint">Callsign</div>
                <div className={`text-sm font-bold ${accentText}`}>{pilotCallsign ?? "Unknown"}</div>
              </div>
              <div className="text-center">
                <div className="text-[11px] uppercase tracking-wider text-ink-faint">Pilot ID</div>
                <div className="font-mono text-xs text-ink-muted">{maskedId}</div>
              </div>
            </div>
          </div>

          <div className="mt-4 text-center">
            <div className={`inline-flex items-center gap-1.5 rounded-chip border px-3 py-1.5 ${isGodCard ? "border-purple-500/30 bg-purple-500/10" : "border-success/30 bg-success/10"}`}>
              <span className={`text-[11px] font-semibold ${isGodCard ? VIOLET_DIM : "text-success"}`}>{isGodCard ? "All Level & Area Restrictions Bypassed" : "Wealth Management Access Granted"}</span>
            </div>
          </div>
        </div>

        {/* Bottom glow strip */}
        <div className={`h-1 bg-gradient-to-r ${stripGradient}`} />
      </div>
    </div>
  );
}
