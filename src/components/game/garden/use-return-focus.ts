"use client";

import { useEffect } from "react";

/** Marks the button the keyboard goes back to when whatever opened a panel has gone. */
export const HOME_FOCUS = { "data-garden-home": "" } as const;

/** Gives the keyboard its place back when a panel closes, unless the next panel already took it. */
export function useReturnFocus(): void {
  useEffect(() => {
    const before = document.activeElement;
    return () => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const target = before instanceof HTMLElement && before.isConnected && before !== document.body
        ? before
        : document.querySelector<HTMLElement>("[data-garden-home]");
      target?.focus({ preventScroll: true });
    };
  }, []);
}
