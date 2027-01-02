"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PANEL_FIELD } from "@/components/game/comms/field";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { sideRailLinks } from "@/lib/navigation";
import { saveSetting } from "./save-setting";

export interface Shortcut { href: string; label: string }

const SLOTS = 5;

export function ShortcutsForm({ current }: { current: Shortcut[] }) {
  const router = useRouter();
  const [slots, setSlots] = useState<readonly (Shortcut | null)[]>(() => Array.from({ length: SLOTS }, (_, i) => current[i] ?? null));
  const [isSaving, setIsSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(index: number, href: string) {
    const found = sideRailLinks.find((link) => link.href === href);
    setSlots((prev) => prev.map((slot, i) => (i === index ? (found ? { href: found.href, label: found.label } : null) : slot)));
    setHasSaved(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setHasSaved(false);
    setError(null);
    const problem = await saveSetting({ customQuicklinks: slots.filter((slot): slot is Shortcut => slot !== null) });
    setIsSaving(false);
    setError(problem);
    if (problem) return;
    setHasSaved(true);
    router.refresh();
  }

  return (
    <Panel>
      <form onSubmit={submit}>
        <h2 className="text-[18px] font-semibold text-ink">Shortcuts</h2>
        <p className="mt-1 text-[15px] text-ink-muted">Add up to {SLOTS} pages to your menu. On a phone they are at the end of More.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {slots.map((slot, i) => (
            <label key={i} className="block text-[14px] text-ink-muted">
              <span className="mb-1 block">Shortcut {i + 1}</span>
              <select value={slot?.href ?? ""} onChange={(e) => pick(i, e.target.value)} className={PANEL_FIELD}>
                <option value="">Empty</option>
                {sideRailLinks.map((link) => <option key={link.href} value={link.href}>{link.label}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ActionButton type="submit" variant="primary" loading={isSaving} loadingLabel="Saving">Save shortcuts</ActionButton>
          <p role="status" className="text-[14px] text-success">{hasSaved ? "Saved. They are in your menu now." : ""}</p>
        </div>
        {error ? <p role="alert" className="mt-2 text-[14px] text-danger">{error}</p> : null}
      </form>
    </Panel>
  );
}
