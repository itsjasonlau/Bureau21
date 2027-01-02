"use client";

import { useResendVerification } from "@/components/auth/use-resend-verification";

/** Thin strip under the top bar for credential sign-ups that have not confirmed their email. */
export function VerifyEmailBanner() {
  const { status, message, resend } = useResendVerification();

  return (
    <div role="status" className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 text-[14px] text-warning">
      <span>Verify your email to send credits to or attack other pilots.</span>
      {status === "sent" ? (
        <span className="text-success">Link sent. Check your inbox.</span>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={status === "sending"}
          className="min-h-[44px] font-semibold underline underline-offset-2 disabled:opacity-60"
        >
          {status === "sending" ? "Sending" : "Resend link"}
        </button>
      )}
      {status === "error" && <span className="text-danger">{message}</span>}
    </div>
  );
}
