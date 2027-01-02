"use client";

import { useState } from "react";
import { amountOf, quickAmounts, whole } from "@/components/game/sheet/amount";
import { AmountField, Facts, SheetNote } from "@/components/game/sheet/sheet-parts";
import styles from "@/components/game/sheet/sheet.module.css";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { sendBlock } from "./bank-math";
import type { BankDesk } from "./use-bank";

/** Credits to another pilot. */
export function SendTab({ desk }: { desk: BankDesk }) {
  const { credits } = desk.accounts;
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const amount = amountOf(text);
  const reason = sendBlock(amount, credits, name);

  return (
    <Paper form="Form 51" subject="Send credits">
      <div className="space-y-5">
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <div className="space-y-5">
            <div>
              <label htmlFor="send-name" className={styles.label}>Who gets them?</label>
              <input id="send-name" type="text" autoComplete="off" spellCheck={false} placeholder="Pilot name" value={name} onChange={(event) => setName(event.target.value)} className={`${styles.field} mt-2`} />
          </div>
          <AmountField label="How many credits?" hint={`You carry ${whole(credits)}`} value={text} onChange={setText} quick={quickAmounts(credits)} />
        </div>
        <div className="space-y-4">
        <Facts rows={[{ label: "Fee", value: "None" }, { label: "They get", value: whole(amount) }]} />
        <ActionButton variant="primary" block onClick={() => desk.ask("transfer", amount, { recipientCallsign: name })} disabled={reason !== null} loading={desk.busy === "transfer"} loadingLabel="Sending">
          <span className="min-w-0 [overflow-wrap:anywhere]">Send {whole(amount)}{name.trim() ? ` to ${name.trim()}` : ""}</span>
        </ActionButton>
        <SheetNote error={desk.error} reason={reason ?? "Check the name. You cannot take credits back once they are sent."} />
        </div>
        </div>
      </div>
    </Paper>
  );
}
