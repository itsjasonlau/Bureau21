"use client";

import { useResendVerification } from "@/components/auth/use-resend-verification";

/** Thin strip under the top bar for credential sign-ups that have not confirmed their email. */
export function VerifyEmailBanner() {
  const { status, message, resend } = useResendVerification();

  return (
    <div role="status" className="mx-auto mt-2 flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-200">
      <span>Verify your email to send credits to or attack other pilots.</span>
      {status === "sent" ? (
        <span className="text-emerald-300">Link sent. Check your inbox.</span>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={status === "sending"}
          className="font-semibold uppercase tracking-[0.08em] text-amber-300 underline-offset-2 hover:text-amber-100 hover:underline focus-visible:underline disabled:opacity-60"
        >
          {status === "sending" ? "Sending..." : "Resend link"}
        </button>
      )}
      {status === "error" && <span className="text-red-300">{message}</span>}
    </div>
  );
}
