"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusScreen } from "@/components/layout/status-screen";
import { actionButtonClass } from "@/components/ui/action-button";

interface ErrorPageProps {
  error: Error & { digest?: string };
  /** Re-fetches and re-renders the failed segment (Next.js 16.3+). */
  retry?: () => void;
  /** Older recovery prop: re-renders without re-fetching. Used as a fallback. */
  reset?: () => void;
}

export default function ErrorPage({ error, retry, reset }: ErrorPageProps) {
  useEffect(() => {
    // Surface the failure in the browser console and any attached error reporter.
    console.error(error);
  }, [error]);

  const recover = retry ?? reset;

  return (
    <StatusScreen
      form="Notice 500"
      title="Something broke on our end"
      actions={
        <>
          {recover ? (
            <button type="button" onClick={() => recover()} className={actionButtonClass({ variant: "primary" })}>
              Try again
            </button>
          ) : null}
          <Link href="/lobby" className={actionButtonClass()}>
            Back to the Bridge
          </Link>
        </>
      }
    >
      <p>This page did not load. Your pilot and credits are safe.</p>
      {error.digest ? (
        <p className="text-[14px]">If you report this, give the number {error.digest}</p>
      ) : null}
    </StatusScreen>
  );
}
