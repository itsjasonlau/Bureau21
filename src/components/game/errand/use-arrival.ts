"use client";

import { useEffect, useRef } from "react";

/**
 * Brings the player and the keyboard focus to a result that appears away from
 * the button that asked for it. Put the ref on an element with tabIndex -1.
 */
export function useArrival(result: object | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) ref.current?.focus();
  }, [result]);
  return ref;
}
