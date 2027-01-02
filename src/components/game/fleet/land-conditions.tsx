"use client";

import { useResendVerification } from "@/components/auth/use-resend-verification";
import type { LandCondition } from "@/lib/fleet/types";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

function VerifyLink() {
  const { status, message, resend } = useResendVerification();
  if (status === "sent") return <span role="status" className="block text-success">Link sent. Check your inbox.</span>;
  return (
    <>
      <button type="button" aria-disabled={status === "sending" || undefined} onClick={() => (status === "sending" ? undefined : void resend())} className={LINK_CLASS}>
        {status === "sending" ? "Sending the link" : "Email me the link"}
      </button>
      {status === "error" ? <span role="alert" className="block text-danger">{message}</span> : null}
    </>
  );
}

function ConditionMark({ met }: { met: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`mt-0.5 h-4 w-4 shrink-0 ${met ? "text-success" : "text-warning"}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {met ? <path d="M2.5 8.5 6.2 12 13.5 4.5" /> : <rect x="2.5" y="2.5" width="11" height="11" strokeWidth={1.5} />}
    </svg>
  );
}

const CONDITION_ACTION: Record<LandCondition["key"], () => React.ReactNode> = {
  raid: () => (
    <a href="#raids" className={LINK_CLASS}>
      Go to pirate raids
    </a>
  ),
  email: () => <VerifyLink />,
  age: () => null,
};

/** Everything needed before taking land, with what is done ticked off. */
export function LandConditions({ conditions }: { conditions: LandCondition[] }) {
  return (
    <ul className="mt-2 space-y-2 text-[14px] leading-relaxed">
      {conditions.map(({ key, met, label }) => (
        <li key={key} className="flex gap-2.5">
          <ConditionMark met={met} />
          <div className={met ? "text-ink-muted" : "text-ink"}>
            <span className="sr-only">{met ? "Done: " : "To do: "}</span>
            {label}
            {met ? null : <div>{CONDITION_ACTION[key]()}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}
