"use client";

import { useRef, type KeyboardEvent } from "react";
import { cx } from "@/components/ui/cx";
import type { BankTab } from "./types";

export const tabId = (tab: BankTab) => `bank-tab-${tab}`;
export const PANEL_ID = "bank-panel";

interface BankTabsProps {
  tabs: readonly { key: BankTab; label: string }[];
  current: BankTab;
  /** While a request runs, its receipt must land on the desk that sent it. */
  isLocked: boolean;
  onPick: (tab: BankTab) => void;
}

/** Arrow keys, Home and End move between tabs; only the open one is in the Tab order. */
export function BankTabs({ tabs, current, isLocked, onPick }: BankTabsProps) {
  const list = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent) {
    const at = tabs.findIndex((tab) => tab.key === current);
    const last = tabs.length - 1;
    const targets: Record<string, number> = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at === 0 ? last : at - 1,
      Home: 0,
      End: last,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (isLocked) return;
    onPick(tabs[next].key);
    list.current?.querySelector<HTMLButtonElement>(`#${tabId(tabs[next].key)}`)?.focus();
  }

  return (
    <div ref={list} role="tablist" aria-label="Bank desks" onKeyDown={onKeyDown} className="grid grid-cols-3 gap-x-1 border-b border-edge sm:flex">
      {tabs.map(({ key, label }) => (
        <button
          key={key}
          id={tabId(key)}
          type="button"
          role="tab"
          aria-selected={key === current}
          aria-controls={PANEL_ID}
          tabIndex={key === current ? 0 : -1}
          aria-disabled={(isLocked && key !== current) || undefined}
          onClick={() => { if (!isLocked) onPick(key); }}
          className={cx(
            "-mb-px min-h-[48px] border-b-2 px-2 text-[16px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-4",
            key === current ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink aria-disabled:cursor-wait aria-disabled:opacity-60"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
