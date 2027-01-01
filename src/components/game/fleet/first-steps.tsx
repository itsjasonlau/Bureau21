"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Countdown } from "@/components/game/fleet/server-clock";
import { actionButtonClass } from "@/components/ui/action-button";
import type { FleetState } from "@/lib/fleet/types";
import { FIRST_STEPS, isBeforeFirstRaid, nextStep, type FleetPage, type NextStep } from "@/lib/fleet-view/first-steps";

/** The page fills in after it loads, so the browser cannot follow a link to one of its parts by itself. */
function useHashScroll() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);
}

function StepList({ current }: { current: number }) {
  return (
    <ol className="grid grid-cols-3 border-t border-edge">
      {FIRST_STEPS.map((label, index) => {
        const isCurrent = index === current;
        const isDone = index < current;
        return (
          <li
            key={label}
            aria-current={isCurrent ? "step" : undefined}
            className={`flex flex-col gap-x-2 border-t-2 px-3 py-2.5 text-[13px] leading-snug sm:flex-row sm:items-baseline sm:px-5 ${
              isCurrent ? "border-accent font-semibold text-ink" : "border-transparent text-ink-muted"
            }`}
          >
            <span className={`font-display text-sm ${isCurrent ? "text-accent" : ""}`}>{index + 1}</span>
            <span>
              {label}
              {isDone ? <span className="text-success"> (done)</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function StepAction({ action }: { action: NextStep["action"] }) {
  const className = actionButtonClass({ variant: "primary", className: "w-full sm:w-auto" });
  if (action.href.startsWith("#")) {
    return (
      <a href={action.href} className={className}>
        {action.label}
      </a>
    );
  }
  return (
    <Link href={action.href} className={className}>
      {action.label}
    </Link>
  );
}

/** Leads both fleet pages until the first raid is won. */
export function FirstSteps({ state, page }: { state: FleetState; page: FleetPage }) {
  useHashScroll();
  if (!isBeforeFirstRaid(state)) return null;
  const step = nextStep(state, page);
  return (
    <section aria-labelledby="first-steps-title" className="ui-panel ui-panel--accent overflow-hidden">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <h2 id="first-steps-title" className="font-display text-lg leading-snug tracking-[0.02em] text-ink">
            {step.title}
          </h2>
          <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-ink-muted">
            {step.readyAt ? (
              <>
                <Countdown to={step.readyAt} lead="First ships ready in" done="Your first ships are ready" className="font-semibold tabular-nums text-ink" />.{" "}
              </>
            ) : null}
            {step.detail}
          </p>
        </div>
        <div className="shrink-0">
          <StepAction action={step.action} />
        </div>
      </div>
      <StepList current={step.current} />
    </section>
  );
}
