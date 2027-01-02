"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FieldProblem } from "@/components/auth/auth-field";
import { AuthSheet, SheetResult } from "@/components/auth/auth-sheet";
import { CONNECTION_PROBLEM } from "@/components/auth/form-problems";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";

const LINK_REFUSED = 400;

type Status = "idle" | "loading" | "refused" | "done";

/**
 * The link only lands here; confirming takes a click that POSTs the token.
 * Mail scanners pre-fetch links with GET, so a GET must never confirm.
 */
function VerifyEmailForm() {
  const token = useSearchParams().get("token") ?? "";
  const [status, setStatus] = useState<Status>("idle");
  const [problem, setProblem] = useState<string | null>(null);

  async function confirm() {
    setStatus("loading");
    setProblem(null);
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (response.ok) {
        setStatus("done");
        return;
      }
      if (response.status === LINK_REFUSED) {
        setStatus("refused");
        return;
      }
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setProblem(payload?.error ?? "Your email was not confirmed. Try again.");
    } catch {
      setProblem(CONNECTION_PROBLEM);
    }
    setStatus("idle");
  }

  if (!token || status === "refused") {
    return (
      <SheetResult title="This link does not work" stamp={{ text: "Void", isGood: false }} isNew={status === "refused"}>
        <p>{token ? "It is not valid, or it has expired." : "Part of it is missing."} Sign in, then ask for a new one in the notice at the top of the page.</p>
        <Link href="/" className={actionButtonClass({ variant: "primary", block: true })}>Go to sign in</Link>
      </SheetResult>
    );
  }

  if (status === "done") {
    return (
      <SheetResult title="Your email is confirmed" stamp={{ text: "Confirmed", isGood: true }} isNew>
        <Link href="/lobby" className={actionButtonClass({ variant: "primary", block: true })}>Go to the Bridge</Link>
      </SheetResult>
    );
  }

  return (
    <SheetResult title="Confirm your email">
      <p>Press the button to show that this email address is yours.</p>
      <FieldProblem isOnPaper message={problem} />
      <ActionButton variant="primary" block onClick={confirm} loading={status === "loading"} loadingLabel="Confirming">Confirm my email</ActionButton>
    </SheetResult>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthSheet form="Form 16" subject="Email check" hasBackLink={false}>
      <Suspense fallback={<p className="text-[16px]">Loading</p>}>
        <VerifyEmailForm />
      </Suspense>
    </AuthSheet>
  );
}
