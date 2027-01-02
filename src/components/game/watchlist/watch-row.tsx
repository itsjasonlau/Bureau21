"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { PilotRow } from "@/components/game/scanner/pilot-row";
import { ActionButton } from "@/components/ui/action-button";

export interface WatchlistEntry {
  id: string;
  blockComms: boolean;
  notes: string;
  targetPilot: { id: string; userId: string; callsign: string; level: number; characterSlug: string };
}

const NOTE_LIMIT = 200;
/** Plain text actions, so Fight stays the one filled button in the row. */
const QUIET = "inline-flex min-h-[44px] items-center border-0 bg-transparent px-0 text-[14px] font-normal text-ink-muted underline decoration-edge-strong underline-offset-4 hover:text-accent";

/** Each of these gives back what went wrong, or null when it worked. */
interface Props {
  entry: WatchlistEntry;
  onUpdate: (id: string, change: { notes: string } | { blockComms: boolean }) => Promise<string | null>;
  onRemove: (id: string) => Promise<string | null>;
}

type Job = "note" | "block" | "remove";

export function WatchRow({ entry, onUpdate, onRemove }: Props) {
  const { id, blockComms, notes, targetPilot: pilot } = entry;
  const [draft, setDraft] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function work(name: Job, task: () => Promise<string | null>) {
    if (job) return;
    setJob(name);
    setError(null);
    const problem = await task();
    setError(problem);
    setJob(null);
    if (name === "note" && !problem) setDraft(null);
  }

  return (
    <li className="py-4">
      <PilotRow pilot={pilot} facts={<><span>ID {pilot.id.slice(-6).toUpperCase()}</span>{blockComms ? <span className="font-semibold text-warning">Messages blocked</span> : null}</>} />
      <div className="mt-2 sm:pl-[72px]">
        {draft !== null ? (
          <NoteForm
            callsign={pilot.callsign}
            draft={draft}
            isSaving={job === "note"}
            onDraft={setDraft}
            onSave={() => void work("note", () => onUpdate(id, { notes: draft }))}
            onCancel={() => { setDraft(null); setError(null); }}
          />
        ) : notes ? <p className="mb-1 max-w-[60ch] text-[16px] text-ink [overflow-wrap:anywhere]">{notes}</p> : null}

        <div className="flex flex-wrap items-center gap-x-5">
          {draft === null ? (
            <ActionButton size="sm" className={QUIET} onClick={() => setDraft(notes)} aria-label={`${notes ? "Edit" : "Add a"} note about ${pilot.callsign}`}>
              {notes ? "Edit note" : "Add a note"}
            </ActionButton>
          ) : null}
          <ActionButton
            size="sm"
            className={QUIET}
            loading={job === "block"}
            loadingLabel="Saving"
            onClick={() => void work("block", () => onUpdate(id, { blockComms: !blockComms }))}
            aria-label={`${blockComms ? "Unblock" : "Block"} messages from ${pilot.callsign}`}
          >
            {blockComms ? "Unblock messages" : "Block messages"}
          </ActionButton>
          <Link href={`/battle/scanner?level=${pilot.level}`} className={QUIET}>Find more at level {pilot.level}</Link>
          <ActionButton
            size="sm"
            className={QUIET}
            loading={job === "remove"}
            loadingLabel="Removing"
            onClick={() => void work("remove", () => onRemove(id))}
            aria-label={`Remove ${pilot.callsign}${blockComms ? " and unblock their messages" : ""}`}
          >
            {blockComms ? "Remove and unblock" : "Remove"}
          </ActionButton>
        </div>
        {error ? <p role="alert" className="mt-2 text-[14px] text-danger">{error}</p> : null}
      </div>
    </li>
  );
}

interface NoteFormProps {
  callsign: string;
  draft: string;
  isSaving: boolean;
  onDraft: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

function NoteForm({ callsign, draft, isSaving, onDraft, onSave, onCancel }: NoteFormProps) {
  function submit(event: FormEvent) {
    event.preventDefault();
    onSave();
  }
  return (
    <form onSubmit={submit} className="mb-3">
      <label className="block text-[14px] font-semibold text-ink">
        Note about {callsign}
        <input
          type="text"
          autoFocus
          value={draft}
          maxLength={NOTE_LIMIT}
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
          className="mt-1 block min-h-[44px] w-full rounded-control border border-edge-strong bg-surface-sunken px-3 text-[16px] font-normal text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <ActionButton type="submit" size="sm" variant="primary" loading={isSaving} loadingLabel="Saving">Save note</ActionButton>
        <ActionButton size="sm" onClick={onCancel}>Cancel</ActionButton>
        <span className="text-[14px] tabular-nums text-ink-muted">{draft.length} of {NOTE_LIMIT} letters. Only you can read it.</span>
      </div>
    </form>
  );
}
