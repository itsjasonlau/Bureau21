"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ServerClock } from "@/components/game/fleet/server-clock";
import type { FleetLink } from "@/components/game/fleet/use-fleet";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import type { FleetState } from "@/lib/fleet/types";

interface FleetGateProps {
  link: FleetLink;
  /** Place name for the closed and loading messages. */
  place: string;
  children: (state: FleetState) => ReactNode;
}

function Notice({ title, message, children }: { title: string; message: string; children: ReactNode }) {
  return (
    <Panel padding="lg" className="max-w-xl">
      <h2 className="font-display text-base uppercase tracking-[0.06em]">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{message}</p>
      <div className="mt-5 flex flex-wrap gap-2">{children}</div>
    </Panel>
  );
}

function LoadingFleet({ place }: { place: string }) {
  return (
    <div>
      <p role="status" className="sr-only">
        Loading {place}
      </p>
      <div aria-hidden="true" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-[420px]" />
        <Skeleton className="h-[260px]" />
      </div>
    </div>
  );
}

/** Loading, not open yet and error states, then the screen with a corrected clock. */
export function FleetGate({ link, place, children }: FleetGateProps) {
  const { snapshot, refresh } = link;
  if (snapshot.phase === "loading") return <LoadingFleet place={place} />;
  if (snapshot.phase === "closed") {
    return (
      <Notice title={`${place} is not open yet`} message="Check back soon. Your ore and credits are safe.">
        <Link href="/primaris/mining-rig" className={actionButtonClass()}>
          Mine some ore
        </Link>
        <Link href="/station" className={actionButtonClass()}>
          Back to Station
        </Link>
      </Notice>
    );
  }
  if (snapshot.phase === "failed") {
    return (
      <Notice title={`${place} could not load`} message={snapshot.message}>
        <ActionButton variant="primary" onClick={() => void refresh()}>
          Try again
        </ActionButton>
      </Notice>
    );
  }
  return (
    <ServerClock offsetMs={snapshot.offsetMs}>
      {snapshot.refreshError ? (
        <p role="status" className="ui-tile mb-3 border-warning/50 px-4 py-3 text-[13px] text-warning">
          These numbers may be old. {snapshot.refreshError}
        </p>
      ) : null}
      {children(snapshot.state)}
    </ServerClock>
  );
}
