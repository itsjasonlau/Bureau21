"use client";

import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { PAPER_BAD, PAPER_FAINT, PAPER_FIELD, PAPER_LABEL } from "./field";

const TITLE_MIN = 3;
const TITLE_MAX = 120;
const BODY_MAX = 2000;

interface BoardFormProps {
  /** Resolves to what went wrong, or null when the post is up. */
  onSubmit: (title: string, body: string) => Promise<string | null>;
  onCancel: () => void;
}

export function BoardForm({ onSubmit, onCancel }: BoardFormProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = whatIsMissing(title.trim(), body.trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (missing || isPosting) return;
    setIsPosting(true);
    setError(null);
    const problem = await onSubmit(title.trim(), body.trim());
    if (!problem) return;
    setError(problem);
    setIsPosting(false);
  }

  return (
    <Paper form="Form 24" subject="New post">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="post-title" className={PAPER_LABEL}>Title</label>
          <input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} autoComplete="off" autoFocus className={PAPER_FIELD} />
        </div>
        <div>
          <label htmlFor="post-body" className={PAPER_LABEL}>Message</label>
          <textarea id="post-body" value={body} onChange={(e) => setBody(e.target.value)} rows={6} maxLength={BODY_MAX} className={PAPER_FIELD} />
          <p className={`mt-1 text-[14px] tabular-nums ${PAPER_FAINT}`}>{body.length.toLocaleString("en-US")} of {BODY_MAX.toLocaleString("en-US")} characters</p>
        </div>
        {error ? <p role="alert" className={`text-[14px] font-semibold ${PAPER_BAD}`}>{error}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          <ActionButton type="submit" variant="primary" disabled={missing !== null} loading={isPosting} loadingLabel="Posting" aria-describedby="post-note">Post it</ActionButton>
          <ActionButton onClick={onCancel}>Cancel</ActionButton>
          <p id="post-note" className="text-[14px]">{missing ?? "Every player can read this."}</p>
        </div>
      </form>
    </Paper>
  );
}

function whatIsMissing(title: string, body: string): string | null {
  if (!title) return "Write a title first.";
  if (title.length < TITLE_MIN) return `The title needs at least ${TITLE_MIN} characters.`;
  return body ? null : "Write a message first.";
}
