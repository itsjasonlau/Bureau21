"use client";

import { useState } from "react";
import { whole } from "@/components/game/sheet/amount";
import { Facts, SheetNote } from "@/components/game/sheet/sheet-parts";
import sheet from "@/components/game/sheet/sheet.module.css";
import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { Paper } from "@/components/ui/paper";
import { SYNDICATE_CREATION_COST } from "@/lib/syndicate";

const NAME = { min: 3, max: 40 };
const TAG = { min: 2, max: 6 };
const ABOUT_MAX = 200;

export const cleanTag = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

export interface Founding { name: string; tag: string; description: string }

interface FoundSheetProps { credits: number; isBusy: boolean; error: string | null; onFound: (form: Founding) => void; onCancel: () => void }

function foundBlock({ name, tag }: Founding, credits: number): string | null {
  if (credits < SYNDICATE_CREATION_COST) return `It costs ${whole(SYNDICATE_CREATION_COST)} credits and you carry ${whole(credits)}.`;
  if (name.trim().length < NAME.min) return `The name needs at least ${NAME.min} letters.`;
  return tag.length < TAG.min ? `The tag needs at least ${TAG.min} letters or numbers.` : null;
}

/** The form to start a new syndicate. */
export function FoundSheet({ credits, isBusy, error, onFound, onCancel }: FoundSheetProps) {
  const [form, setForm] = useState<Founding>({ name: "", tag: "", description: "" });
  const reason = foundBlock(form, credits);
  const set = (change: Partial<Founding>) => setForm((before) => ({ ...before, ...change }));

  return (
    <Paper form="Form 60" subject="New syndicate">
      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div>
            <label htmlFor="syndicate-name" className={sheet.label}>Name</label>
            <input id="syndicate-name" value={form.name} onChange={(event) => set({ name: event.target.value })} maxLength={NAME.max} autoComplete="off" className={cx(sheet.field, "mt-2")} />
          </div>
          <div>
            <label htmlFor="syndicate-tag" className={sheet.label}>Tag</label>
            <input id="syndicate-tag" value={form.tag} onChange={(event) => set({ tag: cleanTag(event.target.value) })} maxLength={TAG.max} autoComplete="off" aria-describedby="syndicate-tag-help" className={cx(sheet.field, "mt-2")} />
            <p id="syndicate-tag-help" className={cx(sheet.faint, "mt-1 text-[14px]")}>{TAG.min} to {TAG.max} letters or numbers</p>
          </div>
        </div>
        <div>
          <label htmlFor="syndicate-about" className={sheet.label}>What is it about? You can leave this empty.</label>
          <textarea id="syndicate-about" value={form.description} onChange={(event) => set({ description: event.target.value })} maxLength={ABOUT_MAX} rows={2} className={cx(sheet.field, "mt-2 resize-none")} />
          <p className={cx(sheet.faint, "mt-1 text-[14px]")}>{ABOUT_MAX - form.description.length} letters left</p>
        </div>
        <Facts rows={[{ label: "Cost in credits", value: whole(SYNDICATE_CREATION_COST) }, { label: "You carry", value: whole(credits) }]} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <ActionButton variant="primary" className="sm:flex-1" onClick={() => onFound(form)} disabled={reason !== null} loading={isBusy} loadingLabel="One moment">Start it for {whole(SYNDICATE_CREATION_COST)} credits</ActionButton>
          <ActionButton onClick={onCancel} disabled={isBusy}>Cancel</ActionButton>
        </div>
        <SheetNote error={error} reason={reason ?? "You become the leader. Other pilots join with your tag."} />
      </div>
    </Paper>
  );
}
