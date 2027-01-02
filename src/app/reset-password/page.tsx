"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthField, FieldProblem } from "@/components/auth/auth-field";
import { AuthSheet, SheetResult } from "@/components/auth/auth-sheet";
import { CONNECTION_PROBLEM, PASSWORD_MIN, passwordProblem } from "@/components/auth/form-problems";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";

const REDIRECT_MS = 2500;

interface Problems { password?: string | null; confirm?: string | null; form?: string | null }

/** Resolves to what went wrong, or null when the password is changed. */
async function resetPassword(body: { email: string; token: string; password: string }): Promise<string | null> {
  try {
    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    return payload?.error ?? "Reset failed. The link may have expired.";
  } catch {
    return CONNECTION_PROBLEM;
  }
}

function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [problems, setProblems] = useState<Problems>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "loading") return;
    const short = passwordProblem(password);
    const found: Problems = { password: short, confirm: !short && password !== confirm ? "The two passwords are not the same." : null };
    setProblems(found);
    if (found.password || found.confirm) {
      document.getElementById(found.password ? "reset-password" : "reset-password-confirm")?.focus();
      return;
    }
    setStatus("loading");
    const refusal = await resetPassword({ email, token, password });
    if (refusal) {
      setProblems({ form: refusal });
      setStatus("idle");
      return;
    }
    setStatus("done");
    setTimeout(() => router.push("/"), REDIRECT_MS);
  }

  if (!token || !email) {
    return (
      <SheetResult title="This link does not work" stamp={{ text: "Void", isGood: false }}>
        <p>Part of it is missing. Ask for a new one and open it from your email.</p>
        <Link href="/forgot-password" className={actionButtonClass({ variant: "primary", block: true })}>Get a new link</Link>
      </SheetResult>
    );
  }

  if (status === "done") {
    return (
      <SheetResult title="Your new password is saved" stamp={{ text: "Saved", isGood: true }} isNew>
        <p>Taking you to sign in.</p>
      </SheetResult>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <h1 className="text-[22px] font-semibold leading-tight">Set a new password</h1>
      {/* Tells a password manager which account this is for. */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <AuthField isOnPaper id="reset-password" name="password" type="password" label="New password" hint={`At least ${PASSWORD_MIN} characters.`} autoComplete="new-password" required value={password} error={problems.password} onChange={(value) => { setPassword(value); setProblems({}); }} />
      <AuthField isOnPaper id="reset-password-confirm" name="confirm" type="password" label="New password again" autoComplete="new-password" required value={confirm} error={problems.confirm} onChange={(value) => { setConfirm(value); setProblems({}); }} />
      <FieldProblem isOnPaper message={problems.form} />
      <ActionButton type="submit" variant="primary" block loading={status === "loading"} loadingLabel="Saving">Save new password</ActionButton>
      {problems.form ? <Link href="/forgot-password" className="inline-flex min-h-[44px] items-center text-[15px] underline underline-offset-4">Get a new link</Link> : null}
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthSheet form="Form 13" subject="New password">
      <Suspense fallback={<p className="text-[16px]">Loading</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthSheet>
  );
}
