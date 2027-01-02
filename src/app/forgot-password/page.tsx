"use client";

import { useState, type FormEvent } from "react";
import { AuthField, FieldProblem } from "@/components/auth/auth-field";
import { AuthSheet, SheetResult } from "@/components/auth/auth-sheet";
import { CONNECTION_PROBLEM, emailProblem } from "@/components/auth/form-problems";
import { ActionButton } from "@/components/ui/action-button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [fieldProblem, setFieldProblem] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "loading") return;
    const input = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const found = emailProblem(input);
    setFieldProblem(found);
    setProblem(null);
    if (found) {
      input.focus();
      return;
    }
    setStatus("loading");
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      // Every answer looks the same, so this page never says who has an account.
      setStatus("done");
    } catch {
      setProblem(CONNECTION_PROBLEM);
      setStatus("idle");
    }
  }

  return (
    <AuthSheet form="Form 11" subject="Lost password">
      {status === "done" ? (
        <SheetResult title="Check your email" isNew>
          <p>If an account exists for <strong className="[overflow-wrap:anywhere]">{email}</strong>, we have sent it a link to set a new password.</p>
          <p>Nothing there? Look in your spam folder. The link works for one hour.</p>
        </SheetResult>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <div>
            <h1 className="text-[22px] font-semibold leading-tight">Forgot your password?</h1>
            <p className="mt-1 text-[16px] leading-relaxed">We can email you a link to set a new one.</p>
          </div>
          <AuthField isOnPaper id="forgot-email" name="email" type="email" label="Email" hint="The one you signed up with." autoComplete="email" required value={email} error={fieldProblem} onChange={(value) => { setEmail(value); setFieldProblem(null); }} />
          <FieldProblem isOnPaper message={problem} />
          <ActionButton type="submit" variant="primary" block loading={status === "loading"} loadingLabel="Sending">Send the link</ActionButton>
        </form>
      )}
    </AuthSheet>
  );
}
