"use client";

import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { PAPER_BAD, PAPER_FAINT, PAPER_FIELD, PAPER_LABEL } from "./field";
import type { SubmittedPost } from "./quickpost-list";

const NAME_MAX = 40;
const BODY_MAX = 500;

interface QuickPostFormProps {
  /** Filled in when this is a reply. */
  to: string;
  onSubmitted: (post: SubmittedPost, notice: string) => void;
}

export function QuickPostForm({ to, onSubmitted }: QuickPostFormProps) {
  const [name, setName] = useState(to);
  const [body, setBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = !name.trim() ? "Write the pilot's name first." : !body.trim() ? "Write a message first." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (missing || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      const res = await fetch("/api/game/quickpost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toCallsign: name.trim(), body: body.trim() }),
      });
      const data = await res.json();
      if (res.ok) onSubmitted(data.post, data.notice);
      else setError(data.error ?? "Your post was not sent.");
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <Paper form="Form 32" subject="Private post">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="quickpost-to" className={PAPER_LABEL}>To</label>
          <input id="quickpost-to" value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="Their full pilot name" autoComplete="off" autoFocus={!to} className={PAPER_FIELD} />
        </div>
        <div>
          <label htmlFor="quickpost-body" className={PAPER_LABEL}>Message</label>
          <textarea id="quickpost-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} rows={5} autoFocus={Boolean(to)} className={PAPER_FIELD} />
          <p className={`mt-1 text-[14px] tabular-nums ${PAPER_FAINT}`}>{body.length} of {BODY_MAX} characters</p>
        </div>
        {error ? <p role="alert" className={`text-[14px] font-semibold ${PAPER_BAD}`}>{error}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          <ActionButton type="submit" variant="primary" disabled={missing !== null} loading={isSending} loadingLabel="Sending" aria-describedby="quickpost-note">Send</ActionButton>
          <p id="quickpost-note" className="text-[14px]">{missing ?? "Do not share your real name, address or password."}</p>
        </div>
      </form>
    </Paper>
  );
}
