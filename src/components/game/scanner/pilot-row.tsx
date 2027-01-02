import Link from "next/link";
import type { ReactNode } from "react";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { actionButtonClass } from "@/components/ui/action-button";

interface Props {
  pilot: { userId: string; callsign: string; level: number; characterSlug: string };
  /** Smaller facts under the level. */
  facts?: ReactNode;
}

/** One pilot in a list: who they are, and the way to go and fight them. */
export function PilotRow({ pilot, facts }: Props) {
  const { userId, callsign, level, characterSlug } = pilot;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 sm:gap-4">
      <PilotAvatar slug={characterSlug} size={56} decorative />
      <div className="min-w-0">
        <Link
          href={`/pilot/${userId}`}
          aria-label={`${callsign}, see their profile`}
          className="-mb-2 pb-2 inline-flex min-h-[44px] max-w-full items-center text-[18px] font-semibold leading-tight text-ink underline decoration-edge-strong underline-offset-4 [overflow-wrap:anywhere] hover:text-accent hover:decoration-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {callsign}
        </Link>
        <p className="flex flex-wrap items-baseline gap-x-3 text-[14px] text-ink-muted">
          <span className="text-[16px] font-semibold tabular-nums text-ink">Level {level}</span>
          {facts}
        </p>
      </div>
      <Link href={`/battle?target=${encodeURIComponent(callsign)}`} aria-label={`Fight ${callsign}`} className={actionButtonClass({ variant: "primary", className: "sm:w-28" })}>
        Fight
      </Link>
    </div>
  );
}
