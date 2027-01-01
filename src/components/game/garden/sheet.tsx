"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface SheetProps {
  title: string;
  note?: string;
  onClose: () => void;
  children: ReactNode;
}

/** A light panel over the garden. It never covers all of it, and the garden keeps working behind it. */
export function Sheet({ title, note, onClose, children }: SheetProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const before = document.activeElement;
    heading.current?.focus({ preventScroll: true });
    return () => { if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }); };
  }, [title]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section
      role="dialog"
      aria-label={title}
      className="garden-sheet pointer-events-auto absolute inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-30 flex max-h-[58dvh] flex-col overflow-hidden rounded-[22px] bg-[#fdf6e6] text-[#1f3b33] shadow-[0_18px_50px_rgba(4,20,24,0.45)] md:inset-x-auto md:bottom-auto md:right-5 md:top-20 md:max-h-[calc(100dvh-7rem)] md:w-[380px]"
    >
      <header className="flex items-start gap-3 px-5 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h2 ref={heading} tabIndex={-1} className="text-xl font-bold leading-tight outline-none">{title}</h2>
          {note && <p className="mt-0.5 text-sm text-[#4b665b]">{note}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#4b665b] transition-colors hover:bg-[#eadfc6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e6b52]">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        </button>
      </header>
      <div className="overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
    </section>
  );
}

interface ActProps {
  onClick: () => void;
  disabled?: boolean;
  quiet?: boolean;
  children: ReactNode;
  label?: string;
}

export function Act({ onClick, disabled, quiet, children, label }: ActProps) {
  const look = quiet
    ? "bg-[#efe3c8] text-[#1f3b33] hover:bg-[#e6d7b5]"
    : "bg-[#1e6b52] text-white hover:bg-[#185a45]";
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold transition-[transform,background-color] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#e9dfc8] disabled:text-[#6a7a70] disabled:active:scale-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e6b52] ${look}`}>
      {children}
    </button>
  );
}

/** Filled pips plus the word, so quality and levels never rely on colour. */
export function Pips({ value, of, label }: { value: number; of: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={label}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`h-2 w-2 rotate-45 rounded-[2px] ${i < value ? "bg-[#e08a2c]" : "bg-[#dccfae]"}`} />
      ))}
    </span>
  );
}

export const money = (n: number) => n.toLocaleString("en-US");
