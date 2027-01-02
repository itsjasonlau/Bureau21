"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PAPER_BAD, PAPER_FAINT, PAPER_FIELD } from "@/components/game/comms/field";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { saveSetting } from "./save-setting";

const NAME_MIN = 2;
const NAME_MAX = 24;

export function NameForm({ current }: { current: string }) {
  const router = useRouter();
  const [name, setName] = useState(current);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(current);
  const [hasSaved, setHasSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = name.trim();
  const blocker = trimmed.length < NAME_MIN ? `A name needs at least ${NAME_MIN} characters.` : trimmed === saved ? "This is your name now." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (blocker || isSaving) return;
    setIsSaving(true);
    setError(null);
    setHasSaved(false);
    const problem = await saveSetting({ callsign: trimmed });
    setIsSaving(false);
    if (problem) {
      setError(problem);
      return;
    }
    setSaved(trimmed);
    setHasSaved(true);
    router.refresh();
  }

  return (
    <Paper form="Form 4" subject="Change of name">
      <form onSubmit={submit}>
        <label htmlFor="settings-callsign" className="block text-[18px] font-semibold">Pilot name</label>
        <p id="name-help" className="mt-1 text-[15px]">Every player can see this, so do not use your real name.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="settings-callsign"
            name="callsign"
            autoComplete="off"
            value={name}
            onChange={(e) => { setName(e.target.value); setError(null); setHasSaved(false); }}
            maxLength={NAME_MAX}
            aria-describedby="name-help name-note"
            className={PAPER_FIELD}
          />
          <ActionButton type="submit" variant="primary" disabled={blocker !== null} loading={isSaving} loadingLabel="Saving" aria-describedby="name-note" className="shrink-0">Save name</ActionButton>
        </div>
        <p id="name-note" className={`mt-2 text-[14px] ${PAPER_FAINT}`}>
          {hasSaved ? "" : `${blocker ?? `${name.length} of ${NAME_MAX} characters.`} `}Use letters, numbers, spaces, - and _.
        </p>
        {hasSaved ? <p role="status" className="mt-1 text-[14px] font-semibold text-[rgb(var(--t-stamp-good))]">Saved. You are {saved} now.</p> : null}
        {error ? <p role="alert" className={`mt-1 text-[14px] font-semibold ${PAPER_BAD}`}>{error}</p> : null}
      </form>
    </Paper>
  );
}
