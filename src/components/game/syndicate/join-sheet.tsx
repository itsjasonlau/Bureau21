"use client";

import { useState } from "react";
import { SheetNote } from "@/components/game/sheet/sheet-parts";
import sheet from "@/components/game/sheet/sheet.module.css";
import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { Paper } from "@/components/ui/paper";
import { cleanTag } from "./found-sheet";

const TAG_MIN = 2;

interface JoinSheetProps { isBusy: boolean; error: string | null; onJoin: (tag: string) => void; onFound: () => void }

/** You are in no syndicate: join one by its tag, or start your own. */
export function JoinSheet({ isBusy, error, onJoin, onFound }: JoinSheetProps) {
  const [tag, setTag] = useState("");
  return (
    <Paper form="Form 61" subject="Join a syndicate">
      <label htmlFor="join-tag" className={sheet.label}>Which tag?</label>
      <form
        className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-stretch"
        onSubmit={(event) => {
          event.preventDefault();
          onJoin(tag);
        }}
      >
        <input id="join-tag" value={tag} onChange={(event) => setTag(cleanTag(event.target.value))} maxLength={6} autoComplete="off" className={cx(sheet.field, "sm:flex-1")} />
        <ActionButton type="submit" variant="primary" disabled={tag.length < TAG_MIN} loading={isBusy} loadingLabel="Joining" className="sm:w-40">Join</ActionButton>
      </form>
      <div className="mt-3"><SheetNote error={error} reason={tag.length < TAG_MIN ? "Type a tag from the list below, or one a friend gave you." : "You join at once. Nobody has to let you in."} /></div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[rgb(var(--t-paper-edge))] pt-4">
        <p className="text-[16px]">Want to lead one instead?</p>
        <ActionButton id="start-syndicate" onClick={onFound} disabled={isBusy}>Start your own</ActionButton>
      </div>
    </Paper>
  );
}
