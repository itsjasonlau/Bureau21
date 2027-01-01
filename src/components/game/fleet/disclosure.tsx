import type { ReactNode } from "react";

export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-[13px] font-semibold text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="h-3 w-3 transition-transform group-open:rotate-90 motion-reduce:transition-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path d="M4 2 8.5 6 4 10" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {label}
      </summary>
      {children}
    </details>
  );
}
