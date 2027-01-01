"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

const CONNECTION_ERROR = "Connection error. Try again.";

interface BlockButtonProps {
  userId: string;
  name: string;
  blocked?: boolean;
  onChange: (blocked: boolean) => void;
}

/** Blocks or unblocks one pilot. The caller removes or restores their content. */
export function BlockButton({ userId, name, blocked = false, onChange }: BlockButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/game/block", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, blocked: !blocked }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "That did not work. Try again.");
        return;
      }
      onChange(!blocked);
    } catch {
      setError(CONNECTION_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ActionButton
        size="sm"
        loading={busy}
        onClick={toggle}
        aria-label={`${blocked ? "Unblock" : "Block"} ${name}`}
      >
        {blocked ? "Unblock" : "Block"}
      </ActionButton>
      {error && (
        <p role="alert" className="basis-full text-[12px] text-danger">
          {error}
        </p>
      )}
    </>
  );
}

interface BlockedPilot {
  userId: string;
  callsign: string;
}

interface BlockedPilotsProps {
  /** Name of the pilot just blocked on this page, if any. */
  justBlocked: string | null;
  onUnblocked: (userId: string) => void;
}

/**
 * Collapsed list of blocked pilots, loaded when opened, so a block can be
 * undone where it was made. Key it by `justBlocked` so a new block never
 * leaves a stale list open.
 */
export function BlockedPilots({ justBlocked, onUnblocked }: BlockedPilotsProps) {
  const [pilots, setPilots] = useState<BlockedPilot[] | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setPilots(null);
    setError(null);
    try {
      const res = await fetch("/api/game/block", { cache: "no-store" });
      if (!res.ok) {
        setError("Could not load your blocked pilots. Try again.");
        return;
      }
      setPilots(((await res.json()) as { pilots: BlockedPilot[] }).pilots);
    } catch {
      setError(CONNECTION_ERROR);
    }
  }

  function toggle() {
    if (!open) void load();
    setOpen(!open);
  }

  return (
    <Panel as="div" variant="inset" padding="sm">
      {justBlocked && (
        <p role="status" className="mb-2 break-words text-[12px] text-ink">
          You blocked {justBlocked}. Their messages are hidden, they cannot reach you by quick post, and they are not told.
        </p>
      )}
      <ActionButton size="sm" onClick={toggle} aria-expanded={open}>
        {open ? "Close blocked pilots" : "Blocked pilots"}
      </ActionButton>
      {open && (
        <div className="mt-2 space-y-1">
          {error && (
            <p role="alert" className="text-[12px] text-danger">
              {error}
            </p>
          )}
          {!error && !pilots && <p className="text-[12px] text-ink-muted">Loading...</p>}
          {pilots?.length === 0 && <p className="text-[12px] text-ink-muted">You have not blocked anyone.</p>}
          {pilots?.map((pilot) => (
            <div key={pilot.userId} className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 flex-1 break-words text-[13px] text-ink">{pilot.callsign}</span>
              <BlockButton
                userId={pilot.userId}
                name={pilot.callsign}
                blocked
                onChange={() => {
                  setPilots((prev) => prev?.filter((p) => p.userId !== pilot.userId) ?? null);
                  onUnblocked(pilot.userId);
                }}
              />
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
