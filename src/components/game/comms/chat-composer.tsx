"use client";

import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { PANEL_FIELD } from "./field";

const MESSAGE_MAX = 500;

/** The box to write in. `onSend` resolves to what went wrong, or null when the message is up. */
export function ChatComposer({ onSend }: { onSend: (text: string) => Promise<string | null> }) {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = input.trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text || isSending) return;
    setIsSending(true);
    setError(null);
    const problem = await onSend(text);
    if (problem) setError(problem);
    else setInput("");
    setIsSending(false);
  }

  return (
    <form onSubmit={submit} className="border-t border-edge p-3">
      {error ? <p role="alert" className="mb-2 text-[14px] text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <input
          aria-label="Your message"
          aria-describedby="chat-note"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Write a message"
          maxLength={MESSAGE_MAX}
          autoComplete="off"
          enterKeyHint="send"
          className={`${PANEL_FIELD} min-w-0 flex-1`}
        />
        <ActionButton type="submit" variant="primary" disabled={!text} loading={isSending} loadingLabel="Sending" aria-describedby="chat-note">Send</ActionButton>
      </div>
      <p id="chat-note" className="mt-2 text-[13px] tabular-nums text-ink-muted">
        {text ? `${input.length} of ${MESSAGE_MAX} characters` : "Write something to send it. Every player can read this."}
      </p>
    </form>
  );
}
