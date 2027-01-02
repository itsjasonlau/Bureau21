"use client";

import { StepAction, useHashScroll } from "@/components/game/fleet/first-steps";
import { Countdown } from "@/components/game/fleet/server-clock";
import { Panel } from "@/components/ui/panel";
import type { FleetState } from "@/lib/fleet/types";
import { isBeforeFirstRaid, nextStep } from "@/lib/fleet-view/first-steps";

/** What to do first in the yard, in one line, until the first raid is won. */
export function YardFirstStep({ state }: { state: FleetState }) {
  useHashScroll();
  if (!isBeforeFirstRaid(state)) return null;
  const { title, detail, readyAt, action } = nextStep(state, "yard");
  return (
    <Panel variant="accent" aria-labelledby="yard-step-title" className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 sm:p-5">
      <div className="min-w-0 flex-1 basis-72">
        <h2 id="yard-step-title" className="text-[18px] font-semibold text-ink">{title}</h2>
        <p className="mt-1 max-w-[75ch] text-[15px] leading-relaxed text-ink-muted">
          {readyAt ? <><Countdown to={readyAt} lead="First ships ready in" done="Your first ships are ready" className="font-semibold tabular-nums text-ink" />. </> : null}
          {detail}
        </p>
      </div>
      <div className="w-full sm:w-auto"><StepAction action={action} variant="secondary" /></div>
    </Panel>
  );
}
