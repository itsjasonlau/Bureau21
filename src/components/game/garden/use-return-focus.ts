"use client";

import { useEffect } from "react";

/** Marks the button the keyboard goes back to when whatever opened a panel has gone. */
export const HOME_FOCUS = { "data-garden-home": "" } as const;

let usesKeys = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => { usesKeys = true; }, true);
  window.addEventListener("pointerdown", () => { usesKeys = false; }, true);
}

/** Gives the keyboard its place back when a panel closes, unless the next panel already took it. */
export function useReturnFocus(): void {
  useEffect(() => {
    const before = document.activeElement;
    return () => {
      if (document.activeElement && document.activeElement !== document.body) return;
      // Browsers draw a focus ring for focus set by code, so a mouse or a finger goes back to the page itself.
      const opener = before instanceof HTMLElement && before.isConnected && before !== document.body ? before : null;
      const target = usesKeys ? opener ?? document.querySelector<HTMLElement>("[data-garden-home]") : document.querySelector<HTMLElement>("main");
      target?.focus({ preventScroll: true });
    };
  }, []);
}
