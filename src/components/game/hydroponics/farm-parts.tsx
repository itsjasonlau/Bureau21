import type { ReactNode } from "react";

export const SELECT_CLASS = "min-h-[48px] w-full min-w-0 rounded-control border border-edge-strong bg-surface-sunken px-3 text-[16px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

/** What the last press in this part of the page did, or why it did not work. */
export function Outcome({ news, error }: { news?: string | null; error?: string | null }) {
  return (
    <>
      <p role="status" className={news ? "mt-3 text-[16px] font-semibold text-success" : "sr-only"}>{news}</p>
      {error ? <p role="alert" className="mt-3 text-[16px] font-semibold text-danger">{error}</p> : null}
    </>
  );
}

interface FarmRowProps { title: string; detail?: string; children?: ReactNode; /** Right side on a wide screen, below on a phone. */ action?: ReactNode }

export function FarmRow({ title, detail, children, action }: FarmRowProps) {
  return (
    <li className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <h3 className="text-[16px] font-semibold text-ink">{title}</h3>
        {detail ? <p className="text-[14px] text-ink">{detail}</p> : null}
        <div className="max-w-[65ch] text-[14px] text-ink-muted">{children}</div>
      </div>
      {action ? <div className="shrink-0 sm:min-w-[11rem]">{action}</div> : null}
    </li>
  );
}
