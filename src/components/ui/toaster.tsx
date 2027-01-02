"use client";

import { useEffect, useSyncExternalStore } from "react";

export type ToastTone = "gain" | "loss" | "info" | "levelup";

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

const TOAST_DURATION_MS = 3500;
const LEVEL_UP_DURATION_MS = 5000;
const MAX_VISIBLE_TOASTS = 4;

type Listener = () => void;

let toasts: readonly Toast[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
const EMPTY: readonly Toast[] = [];

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** Show a short, auto-dismissing message in the shared toaster. */
export function toast(message: string, tone: ToastTone = "info"): number {
  const id = nextId++;
  toasts = [...toasts, { id, message, tone }].slice(-MAX_VISIBLE_TOASTS);
  emit();
  return id;
}

const TONE_CLASS: Record<ToastTone, string> = {
  gain: "text-[15px] font-semibold text-[rgb(var(--t-stamp-good))]",
  loss: "text-[15px] font-semibold text-[rgb(var(--t-stamp-bad))]",
  info: "text-[15px]",
  levelup: "font-display text-[18px] font-semibold",
};

function ToastItem({ item }: { item: Toast }) {
  useEffect(() => {
    const duration = item.tone === "levelup" ? LEVEL_UP_DURATION_MS : TOAST_DURATION_MS;
    const timer = setTimeout(() => dismissToast(item.id), duration);
    return () => clearTimeout(timer);
  }, [item.id, item.tone]);

  return (
    <li
      className={`ui-paper toast-enter pointer-events-auto flex items-center gap-3 border border-[rgb(var(--t-paper-edge))] py-3 pl-4 pr-3 leading-snug shadow-lg ${TONE_CLASS[item.tone]}`}
    >
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.message}</span>
      <button
        type="button"
        onClick={() => dismissToast(item.id)}
        className="-my-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-[15px] text-[rgb(var(--t-paper-faint))] hover:text-[rgb(var(--t-paper-ink))] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[rgb(var(--t-paper-ink))]"
      >
        <span aria-hidden="true">✕</span>
        <span className="sr-only">Dismiss</span>
      </button>
    </li>
  );
}

/**
 * Renders queued toasts. The live region is always mounted so screen readers
 * announce messages added later. Sits above the mobile tab bar.
 */
export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => toasts, () => EMPTY);

  return (
    <>
      {/* Announce message text only, so the Dismiss buttons are not read out. */}
      <div role="status" aria-live="polite" className="sr-only">
        {items.map((item) => (
          <p key={item.id}>{item.message}</p>
        ))}
      </div>
      <div className="toaster pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4 lg:inset-x-auto lg:right-4">
        <ul className="flex w-full max-w-sm flex-col gap-2">
          {items.map((item) => (
            <ToastItem key={item.id} item={item} />
          ))}
        </ul>
      </div>
    </>
  );
}
