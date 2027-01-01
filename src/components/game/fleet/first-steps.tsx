"use client";

import "./fleet.css";
import Link from "next/link";
import { useEffect } from "react";
import { ShipArt } from "@/components/game/fleet/art";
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
    <ol className="relative grid grid-cols-3 border-t border-edge bg-[#04090d]/60">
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
    <section aria-labelledby="first-steps-title" className="fleet-space fleet-bay overflow-hidden rounded-panel ring-1 ring-edge">
      <div aria-hidden="true" className="fleet-bay-lines" />
      <ShipArt
        ship={step.current === 0 ? "inspector" : "clerk"}
        pirate={step.current === 1}
        sizes="(min-width: 640px) 560px, 300px"
        eager
        className="fleet-hull fleet-rolled-out absolute right-[-3rem] top-[-1rem] h-auto w-[280px] sm:right-0 sm:top-1/2 sm:mt-[-175px] sm:w-[520px]"
      />
      <div className="fleet-steps-shade absolute inset-0" />
      <div className="relative flex flex-col items-start gap-4 p-4 pt-32 sm:min-h-[250px] sm:justify-center sm:p-8">
        <div className="fleet-label min-w-0">
          <h2 id="first-steps-title" className="font-display text-2xl leading-tight tracking-[0.02em] text-ink sm:text-3xl">
            {step.title}
          </h2>
          <p className="mt-2 max-w-[46ch] text-[15px] leading-relaxed text-ink-muted">
            {step.readyAt ? (
              <>
                <Countdown to={step.readyAt} lead="First ships ready in" done="Your first ships are ready" className="font-semibold tabular-nums text-ink" />.{" "}
              </>
            ) : null}
            {step.detail}
          </p>
        </div>
        <div className="w-full shrink-0 sm:w-auto">
          <StepAction action={step.action} />
        </div>
      </div>
      <StepList current={step.current} />
    </section>
  );
}
