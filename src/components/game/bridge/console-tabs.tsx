"use client";

import { useRef, type KeyboardEvent } from "react";

export const CONSOLE_TABS = ["ops", "gear", "missions"] as const;
export type ConsoleTab = (typeof CONSOLE_TABS)[number];

export const tabId = (tab: ConsoleTab) => `console-tab-${tab}`;
export const panelId = (tab: ConsoleTab) => `console-panel-${tab}`;

function nextIndex(key: string, index: number): number | null {
  const count = CONSOLE_TABS.length;
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  return key === "End" ? count - 1 : null;
}

interface ConsoleTabsProps {
  tab: ConsoleTab;
  onChange: (tab: ConsoleTab) => void;
  labels: Record<ConsoleTab, string>;
}

/** WAI-ARIA tabs: arrow keys, Home and End move between tabs (automatic activation). */
export function ConsoleTabs({ tab, onChange, labels }: ConsoleTabsProps) {
  const refs = useRef<Partial<Record<ConsoleTab, HTMLButtonElement | null>>>({});

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = nextIndex(event.key, CONSOLE_TABS.indexOf(tab));
    if (index === null) return;
    event.preventDefault();
    onChange(CONSOLE_TABS[index]);
    refs.current[CONSOLE_TABS[index]]?.focus();
  }

  return (
    <div role="tablist" aria-label="Pilot console sections" onKeyDown={handleKeyDown} className="flex">
      {CONSOLE_TABS.map((name) => {
        const isSelected = tab === name;
        return (
          <button
            key={name}
            ref={(element) => {
              refs.current[name] = element;
            }}
            type="button"
            role="tab"
            id={tabId(name)}
            aria-selected={isSelected}
            aria-controls={panelId(name)}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(name)}
            className={`min-h-[44px] whitespace-nowrap border-b-2 px-2 text-[14px] sm:px-3 font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
              isSelected ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {labels[name]}
          </button>
        );
      })}
    </div>
  );
}
