import type { InputHTMLAttributes } from "react";
import { PANEL_FIELD, PAPER_BAD, PAPER_FAINT, PAPER_FIELD } from "@/components/game/comms/field";
import { cx } from "@/components/ui/cx";

interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "id"> {
  id: string;
  label: string;
  /** Shown before the player types, such as the password rule. */
  hint?: string;
  error?: string | null;
  isOnPaper?: boolean;
  onChange: (value: string) => void;
}

/** A labelled input with its rule above and what went wrong below. */
export function AuthField({ id, label, hint, error, isOnPaper = false, onChange, ...input }: AuthFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-[15px] font-semibold">{label}</label>
      {hint ? <p id={hintId} className={cx("mt-0.5 text-[14px] leading-snug", isOnPaper ? PAPER_FAINT : "text-ink-muted")}>{hint}</p> : null}
      <input
        {...input}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hintId, errorId) || undefined}
        className={cx("mt-1.5", isOnPaper ? PAPER_FIELD : PANEL_FIELD)}
      />
      <FieldProblem id={errorId} isOnPaper={isOnPaper} message={error} />
    </div>
  );
}

interface FieldProblemProps { id?: string; message?: string | null; isOnPaper?: boolean }

export function FieldProblem({ id, message, isOnPaper = false }: FieldProblemProps) {
  if (!message) return null;
  return <p id={id} role="alert" className={cx("mt-1.5 text-[14px] font-semibold", isOnPaper ? PAPER_BAD : "text-danger")}>{message}</p>;
}
