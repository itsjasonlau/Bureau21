"use client";

import { useState } from "react";
import { useNow } from "@/components/use-now";
import { afterSpend, motivationAt, msUntilMotivation, waitText, type MotivationSeed } from "./regen";

const TICK_MS = 10_000;

/** Motivation that keeps counting up while the page is open. */
export function useMotivation(initial: MotivationSeed, serverNow: number) {
  const now = useNow(serverNow, TICK_MS);
  const [seed, setSeed] = useState(initial);
  const have = motivationAt(seed, now);

  /** Why this cannot be paid for yet and when it can, or null when it can. */
  function shortage(cost: number): string | null {
    if (have >= cost) return null;
    const wait = msUntilMotivation(seed, cost, now);
    const gap = `You need ${cost} motivation and have ${have}.`;
    return wait === null ? gap : `${gap} You will have enough in ${waitText(wait)}.`;
  }

  return { now, have, shortage, settle: (left: number) => setSeed((current) => afterSpend(current, left, Date.now())) };
}
