import Link from "next/link";
import type { PathStep } from "@/lib/bridge/path";

export interface PathGroup {
  name: string;
  steps: readonly PathStep[];
}

function StepMark({ done, number }: { done: boolean; number: number }) {
  if (!done) return <span className="w-4 shrink-0 text-sm font-semibold tabular-nums text-ink-faint" aria-hidden="true">{number}</span>;
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-0.5 h-4 w-4 shrink-0 text-success" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 8.5 6.2 12 13.5 4.5" />
    </svg>
  );
}

function Step({ step, number, isCurrent }: { step: PathStep; number: number; isCurrent: boolean }) {
  const body = (
    <>
      <StepMark done={step.done} number={number} />
      <span className="min-w-0">
        <span className={`block text-[14px] leading-snug ${step.done ? "text-ink-muted" : "font-semibold text-ink"}`}>
          {step.label}
          <span className="sr-only">{step.done ? " (done)" : " (to do)"}</span>
        </span>
        {isCurrent && !step.done ? <span className="mt-0.5 block text-[14px] leading-snug text-ink-muted">{step.hint}</span> : null}
      </span>
    </>
  );
  const className = `flex w-full items-start gap-2 border-l-2 px-3 md:border-l-0 md:border-t-2 md:px-4 md:py-2.5 ${
    step.done ? "py-1.5" : "min-h-[44px] py-2.5"
  } ${
    isCurrent ? "border-accent bg-accent/10" : "border-transparent"
  }`;
  return (
    <li aria-current={isCurrent ? "step" : undefined} className="flex">
      {step.done ? (
        <div className={className}>{body}</div>
      ) : (
        <Link href={step.href} className={`${className} transition-colors hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent`}>
          {body}
        </Link>
      )}
    </li>
  );
}

/** Progress from the first claim to the first land. A finished part is dropped, and the part in play is open. */
export function PathPanel({ groups, current }: { groups: readonly PathGroup[]; current?: PathStep["id"] }) {
  const open = groups.filter((group) => group.steps.some((step) => !step.done));
  if (open.length === 0) return null;
  return (
    <div className="divide-y divide-edge border-t border-edge bg-surface-sunken/40">
      {open.map((group) => (
        <details key={group.name} open={group.steps.some((step) => step.id === current)} className="group/path">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-3 px-4 text-[14px] text-ink-muted transition-colors hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-6 [&::-webkit-details-marker]:hidden">
            <span className="font-semibold text-ink">{group.name}</span>
            <span className="tabular-nums">
              {group.steps.filter((step) => step.done).length} of {group.steps.length} done
            </span>
            <svg aria-hidden="true" viewBox="0 0 12 12" className="ml-auto h-3 w-3 transition-transform group-open/path:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M2 4.5 6 8.5 10 4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <ol className="grid pb-2 md:grid-cols-5 md:px-2">
            {group.steps.map((step, index) => (
              <Step key={step.id} step={step} number={index + 1} isCurrent={step.id === current} />
            ))}
          </ol>
        </details>
      ))}
    </div>
  );
}
