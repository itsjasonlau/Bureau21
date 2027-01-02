"use client";

import { useEffect, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import styles from "./auth.module.css";
import { CONNECTION_PROBLEM, signInProblem } from "./form-problems";
import { GoogleMark } from "./google-mark";
import { LandingExperience } from "./landing-experience";
import { SIGN_IN_PROBLEM_ID, SignInForm, type SignInValues } from "./sign-in-form";
import { SignUpForm, type SignUpValues } from "./sign-up-form";
import { submitGoogle } from "./submit-to-nextauth";

type AuthMode = "signin" | "onboarding";

const MODES: readonly { id: AuthMode; label: string }[] = [{ id: "signin", label: "Sign in" }, { id: "onboarding", label: "Sign up" }];

const TAB_CLASS = "min-h-[48px] flex-1 border-b-2 px-3 text-[16px] font-semibold transition-colors";

export function LoginPanel({ errorCode }: { errorCode: string | null }) {
  const [mode, setMode] = useState<AuthMode>(errorCode ? "signin" : "onboarding");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState(() => signInProblem(errorCode));
  // Kept here so that looking at the other tab loses nothing.
  const [signIn, setSignIn] = useState<SignInValues>({ email: "", password: "" });
  const [signUp, setSignUp] = useState<SignUpValues>({ pilotName: "", email: "", password: "", hasAgreed: false });

  // A refused sign-in reloads the page at the top, far from the form. Focus reads the reason out.
  useEffect(() => {
    if (!errorCode) return;
    const reason = document.getElementById(SIGN_IN_PROBLEM_ID);
    reason?.scrollIntoView({ behavior: "instant", block: "center" });
    reason?.focus({ preventScroll: true });
  }, [errorCode]);

  function show(next: AuthMode) {
    if (next !== mode) setProblem(null);
    setMode(next);
  }

  async function withGoogle() {
    setProblem(null);
    setIsBusy(true);
    try {
      await submitGoogle();
    } catch {
      setProblem(CONNECTION_PROBLEM);
      setIsBusy(false);
    }
  }

  const form = { problem, onProblem: setProblem, isBusy, onBusy: setIsBusy };

  return (
    <LandingExperience onBoard={() => show("onboarding")} onSignIn={() => show("signin")}>
      <div className={cx(styles.onLanding, "text-ink")}>
        <div role="group" aria-label="Sign in or sign up" className="mb-5 flex border-b border-edge">
          {MODES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={mode === id} disabled={isBusy} onClick={() => show(id)} className={cx(TAB_CLASS, mode === id ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink")}>
              {label}
            </button>
          ))}
        </div>

        {mode === "signin" ? <SignInForm values={signIn} onChange={setSignIn} {...form} /> : <SignUpForm values={signUp} onChange={setSignUp} {...form} />}

        <p className="my-4 text-center text-[14px] text-ink-muted">or</p>
        <ActionButton block onClick={withGoogle} disabled={isBusy}>
          <GoogleMark />
          Continue with Google
        </ActionButton>
      </div>
    </LandingExperience>
  );
}
