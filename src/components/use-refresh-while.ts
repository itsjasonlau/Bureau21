"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const REFRESH_MS = 30_000;

/** Loads the page's numbers again every 30 seconds while the player waits for something to come back. */
export function useRefreshWhile(isWaiting: boolean): void {
  const router = useRouter();

  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [isWaiting, router]);
}
