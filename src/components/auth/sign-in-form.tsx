"use client";

import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { AuthField, FieldProblem } from "./auth-field";
import styles from "./auth.module.css";
import { CONNECTION_PROBLEM, emailProblem, passwordProblem } from "./form-problems";
import { submitCredentials } from "./submit-to-nextauth";

export interface SignInValues { email: string; password: string }

/** What both forms share with the panel around them. */
export interface AuthFormProps<T> {
  values: T;
  onChange: (values: T) => void;
  /** About the whole form, not one field. */
  problem: string | null;
  onProblem: (problem: string | null) => void;
  isBusy: boolean;
  onBusy: (isBusy: boolean) => void;
}

export const SIGN_IN_PROBLEM_ID = "signin-problem";

interface Problems { email?: string | null; password?: string | null }

export function SignInForm({ values, onChange, problem, onProblem, isBusy, onBusy }: AuthFormProps<SignInValues>) {
  const [problems, setProblems] = useState<Problems>({});

  function set(change: Partial<SignInValues>) {
    onChange({ ...values, ...change });
    setProblems((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(change).map((key) => [key, null])) }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    onProblem(null);
    const emailInput = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const found: Problems = { email: emailProblem(emailInput), password: passwordProblem(values.password) };
    setProblems(found);
    if (found.email || found.password) {
      document.getElementById(found.email ? "signin-email" : "signin-password")?.focus();
      return;
    }
    onBusy(true);
    try {
      await submitCredentials(values.email, values.password);
    } catch {
      onProblem(CONNECTION_PROBLEM);
      onBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <AuthField id="signin-email" name="email" type="email" label="Email" autoComplete="username" required value={values.email} error={problems.email} onChange={(email) => set({ email })} />
      <AuthField id="signin-password" name="password" type="password" label="Password" autoComplete="current-password" required value={values.password} error={problems.password} onChange={(password) => set({ password })} />
      {problem ? <div id={SIGN_IN_PROBLEM_ID} tabIndex={-1} className="focus:outline-none"><FieldProblem message={problem} /></div> : null}
      <ActionButton type="submit" variant="primary" block loading={isBusy} loadingLabel="Signing in">Sign in</ActionButton>
      <p className="text-center text-[15px]">
        <a href="/forgot-password" className={`${styles.link} inline-flex min-h-[44px] items-center`}>Forgot your password?</a>
      </p>
    </form>
  );
}
