import type { ReactNode } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";

export interface EntryLine { label: string; value: string; note?: string }

interface EntryFormProps {
  form: string;
  subject: string;
  lines: readonly EntryLine[];
  /** Why the fight cannot start, or null. */
  blocked: string | null;
  action: string;
  isCalling: boolean;
  onEnter: () => void;
  children?: ReactNode;
}

/** What a fight costs and pays, signed by pressing the button. */
export function EntryForm({ form, subject, lines, blocked, action, isCalling, onEnter, children }: EntryFormProps) {
  return (
    <Paper form={form} subject={subject}>
      {children}
      <dl className="divide-y divide-[rgb(var(--t-paper-edge))]">
        {lines.map(({ label, value, note }) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3 first:pt-0">
            <dt className="text-[16px]">
              {label}
              {note ? <span className="block text-[14px] text-[rgb(var(--t-paper-faint))]">{note}</span> : null}
            </dt>
            <dd className="shrink-0 text-right text-[18px] font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <ActionButton variant="primary" block className="mt-3" disabled={blocked !== null} loading={isCalling} loadingLabel="Starting" onClick={onEnter}>
        {action}
      </ActionButton>
      {blocked ? <p className="mt-3 text-[14px]">{blocked}</p> : null}
    </Paper>
  );
}
