"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper, Stamp } from "@/components/ui/paper";
import { WatchRow, type WatchlistEntry } from "./watchlist/watch-row";

const OFFLINE = "Connection error. Nothing changed. Try again.";

type Answer = { entry: WatchlistEntry } & { error?: string };

async function ask(method: "POST" | "PUT" | "DELETE", body: object): Promise<{ data: Answer | null; error: string | null }> {
  try {
    const res = await fetch("/api/game/battle/watchlist", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return res.ok ? { data, error: null } : { data: null, error: data.error ?? "That did not work. Try again." };
  } catch {
    return { data: null, error: OFFLINE };
  }
}

export function WatchlistClient({ initialEntries }: { initialEntries: WatchlistEntry[] }) {
  const [entries, setEntries] = useState(initialEntries);
  const [status, setStatus] = useState("");

  async function add(callsign: string): Promise<string | null> {
    const { data, error } = await ask("POST", { targetCallsign: callsign });
    if (!data) return error;
    setEntries((current) => [data.entry, ...current]);
    setStatus(`${data.entry.targetPilot.callsign} added.`);
    return null;
  }

  async function update(id: string, change: { notes: string } | { blockComms: boolean }): Promise<string | null> {
    const { error } = await ask("PUT", { id, ...change });
    if (error) return error;
    setEntries((current) => current.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));
    setStatus("notes" in change ? "Note saved." : change.blockComms ? "Messages blocked." : "Messages unblocked.");
    return null;
  }

  async function remove(id: string): Promise<string | null> {
    const { error } = await ask("DELETE", { id });
    if (error) return error;
    const gone = entries.find((entry) => entry.id === id);
    setEntries((current) => current.filter((entry) => entry.id !== id));
    setStatus(gone ? `${gone.targetPilot.callsign} removed.` : "Removed.");
    return null;
  }

  return (
    <div className="space-y-4">
      <AddPilot onAdd={add} />
      <p role="status" className={status ? "text-[14px] font-semibold text-success" : "sr-only"}>{status}</p>
      {entries.length === 0 ? (
        <Paper form="Form 22" subject="Watchlist" className="overflow-x-clip">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-[20px] font-semibold">Nobody on your list yet</h2>
              <p className="mt-1 max-w-[46ch] text-[16px]">Type a callsign above, or use the scanner to find pilots.</p>
            </div>
            <Stamp isGood={false}>Empty</Stamp>
          </div>
          <Link href="/battle/scanner" className={actionButtonClass({ variant: "primary", className: "mt-4" })}>Open the scanner</Link>
        </Paper>
      ) : (
        <Panel>
          <h2 className="text-[20px] font-semibold text-ink">{entries.length} {entries.length === 1 ? "pilot" : "pilots"}</h2>
          <p className="mt-1 max-w-[68ch] text-[14px] leading-relaxed text-ink-muted">
            When you block messages, that pilot cannot send you quick posts, and their chat and board posts are hidden from you.
            They can still fight you. They are not told.
          </p>
          <ul className="mt-2 divide-y divide-edge">
            {entries.map((entry) => <WatchRow key={entry.id} entry={entry} onUpdate={update} onRemove={remove} />)}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function AddPilot({ onAdd }: { onAdd: (callsign: string) => Promise<string | null> }) {
  const [callsign, setCallsign] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (isAdding) return;
    if (!callsign.trim()) {
      setError("Type a callsign first.");
      return;
    }
    setIsAdding(true);
    setError(null);
    const problem = await onAdd(callsign.trim());
    setError(problem);
    if (!problem) setCallsign("");
    setIsAdding(false);
  }

  return (
    <Panel>
      <form onSubmit={submit} noValidate>
        <label htmlFor="watch-callsign" className="text-[16px] font-semibold text-ink">Add a pilot by callsign</label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="watch-callsign"
            type="text"
            autoComplete="off"
            value={callsign}
            onChange={(e) => { setCallsign(e.target.value); setError(null); }}
            maxLength={40}
            aria-invalid={error !== null}
            aria-describedby={error ? "watch-callsign-error" : undefined}
            className="min-h-[44px] min-w-0 flex-1 rounded-control border border-edge-strong bg-surface-sunken px-3 text-[16px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          />
          <ActionButton type="submit" loading={isAdding} loadingLabel="Adding" className="sm:w-28">Add</ActionButton>
        </div>
        {error ? <p id="watch-callsign-error" role="alert" className="mt-2 text-[14px] text-danger">{error}</p> : null}
      </form>
    </Panel>
  );
}
