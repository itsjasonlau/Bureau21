"use client";

import { useState } from "react";

type Status = "idle" | "sending" | "sent" | "error";

/** Emails the signed-in pilot a fresh verification link. */
export function useResendVerification() {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function resend() {
    setStatus("sending");
    try {
      const response = await fetch("/api/auth/verify-email/resend", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setMessage(payload?.error ?? "Could not send the link. Try again later.");
        setStatus("error");
        return;
      }
      setStatus("sent");
    } catch {
      setMessage("Connection error. Try again.");
      setStatus("error");
    }
  }

  return { status, message, resend };
}
