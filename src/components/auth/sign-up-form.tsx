"use client";

import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { AuthField, FieldProblem } from "./auth-field";
import styles from "./auth.module.css";
import { CONNECTION_PROBLEM, emailProblem, inPlainWords, isNameProblem, PASSWORD_MIN, passwordProblem } from "./form-problems";
import type { AuthFormProps } from "./sign-in-form";
import { submitCredentials } from "./submit-to-nextauth";

export interface SignUpValues { pilotName: string; email: string; password: string; hasAgreed: boolean }

type Problems = Partial<Record<keyof SignUpValues, string | null>>;

const NAME_MIN = 2;
const FIELD_IDS = { pilotName: "onboard-alias", email: "onboard-email", password: "onboard-password", hasAgreed: "onboard-consent" } as const;
const FIELDS = Object.keys(FIELD_IDS) as (keyof SignUpValues)[];

/** Resolves to what went wrong, or null when the account is made. */
async function register({ pilotName, email, password }: SignUpValues): Promise<string | null> {
  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pilotName, email, password }),
    });
    if (response.ok) return null;
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    return inPlainWords(payload?.error ?? "Your account was not made. Try again.");
  } catch {
    return CONNECTION_PROBLEM;
  }
}

export function SignUpForm({ values, onChange, problem, onProblem, isBusy, onBusy }: AuthFormProps<SignUpValues>) {
  const [problems, setProblems] = useState<Problems>({});
  const [isMade, setIsMade] = useState(false);

  function set(change: Partial<SignUpValues>) {
    onChange({ ...values, ...change });
    setProblems((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(change).map((key) => [key, null])) }));
  }

  function showProblems(found: Problems): boolean {
    setProblems(found);
    const first = FIELDS.find((field) => found[field]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
    return first !== undefined;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    onProblem(null);
    const emailInput = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const hasProblems = showProblems({
      pilotName: values.pilotName.trim().length < NAME_MIN ? `The pilot name needs at least ${NAME_MIN} characters.` : null,
      email: emailProblem(emailInput),
      password: passwordProblem(values.password),
      hasAgreed: values.hasAgreed ? null : "Tick this box to sign up.",
    });
    if (hasProblems) return;

    onBusy(true);
    const refusal = await register(values);
    if (refusal) {
      onBusy(false);
      if (isNameProblem(refusal)) showProblems({ pilotName: refusal });
      else onProblem(refusal);
      return;
    }
    setIsMade(true);
    try {
      await submitCredentials(values.email, values.password);
    } catch {
      setIsMade(false);
      onBusy(false);
      onProblem("Your account is made, but signing in did not work. Use Sign in above.");
    }
  }

  return (
    <div className={styles.sheet}>
      <Paper form="Form 10" subject="New pilot">
        <form onSubmit={submit} noValidate className="space-y-4">
          <AuthField isOnPaper id={FIELD_IDS.pilotName} name="alias" type="text" label="Pilot name" hint="Every player can see it, so do not use your real name." autoComplete="off" required value={values.pilotName} error={problems.pilotName} onChange={(pilotName) => set({ pilotName })} />
          <AuthField isOnPaper id={FIELD_IDS.email} name="email" type="email" label="Email" hint="Other players never see it." autoComplete="email" required value={values.email} error={problems.email} onChange={(email) => set({ email })} />
          <AuthField isOnPaper id={FIELD_IDS.password} name="password" type="password" label="Password" hint={`At least ${PASSWORD_MIN} characters.`} autoComplete="new-password" required value={values.password} error={problems.password} onChange={(password) => set({ password })} />
          <div>
            <label htmlFor={FIELD_IDS.hasAgreed} className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1 text-[15px] leading-snug">
              <input
                id={FIELD_IDS.hasAgreed}
                type="checkbox"
                required
                checked={values.hasAgreed}
                onChange={(event) => set({ hasAgreed: event.target.checked })}
                aria-invalid={problems.hasAgreed ? true : undefined}
                aria-describedby={problems.hasAgreed ? "onboard-consent-error" : undefined}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--t-paper-ink))]"
              />
              I agree that Bureau 21 makes me an account and keeps data about my visits to run the game.
            </label>
            <FieldProblem id="onboard-consent-error" isOnPaper message={problems.hasAgreed} />
          </div>
          <FieldProblem isOnPaper message={problem} />
          <ActionButton type="submit" variant="primary" block loading={isBusy} loadingLabel={isMade ? "Signing in" : "Making your account"}>Sign up</ActionButton>
          <p role="status" className={isMade ? "text-center text-[14px] font-semibold text-[rgb(var(--t-stamp-good))]" : "sr-only"}>{isMade ? "Your account is made. Next, pick how you look." : ""}</p>
        </form>
      </Paper>
    </div>
  );
}
