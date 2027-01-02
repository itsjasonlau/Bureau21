"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { Panel } from "@/components/ui/panel";

export const FARM_TABS = [
  { key: "places", label: "Places" },
  { key: "equipment", label: "Equipment" },
  { key: "staff", label: "Staff" },
  { key: "research", label: "Research" },
  { key: "log", label: "Log" },
] as const;

export type FarmTab = (typeof FARM_TABS)[number]["key"];

const tabId = (key: FarmTab) => `farm-tab-${key}`;
const PANEL_ID = "farm-tab-panel";
const LAST = FARM_TABS.length - 1;

/** Arrow keys, Home and End move between tabs. */
export function FarmTabs({ current, onPick, children }: { current: FarmTab; onPick: (tab: FarmTab) => void; children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent) {
    const at = FARM_TABS.findIndex((tab) => tab.key === current);
    const targets: Record<string, number> = { ArrowRight: at === LAST ? 0 : at + 1, ArrowLeft: at === 0 ? LAST : at - 1, Home: 0, End: LAST };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onPick(FARM_TABS[next].key);
    list.current?.querySelector<HTMLButtonElement>(`#${tabId(FARM_TABS[next].key)}`)?.focus();
  }

  return (
    <section aria-label="Run your farm">
      <div ref={list} role="tablist" aria-label="Run your farm" onKeyDown={onKeyDown} className="mb-4 grid grid-cols-3 gap-x-1 border-b border-edge sm:flex">
        {FARM_TABS.map(({ key, label }) => (
          <button
            key={key}
            id={tabId(key)}
            type="button"
            role="tab"
            aria-selected={key === current}
            aria-controls={PANEL_ID}
            tabIndex={key === current ? 0 : -1}
            onClick={() => onPick(key)}
            className={`-mb-px min-h-[48px] border-b-2 px-2 text-[16px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-4 ${key === current ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <Panel as="div" id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(current)} tabIndex={-1} className="focus:outline-none">{children}</Panel>
    </section>
  );
}
