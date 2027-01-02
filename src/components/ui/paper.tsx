import type { ReactNode } from "react";
import { cx } from "./cx";

interface PaperProps {
  /** Printed top left, such as "Form 9". */
  form: string;
  /** Printed top right, such as what the form is for. */
  subject?: string;
  className?: string;
  children: ReactNode;
}

/** A sheet of Bureau paperwork: results, notices and empty states. */
export function Paper({ form, subject, className, children }: PaperProps) {
  return (
    <div className={cx("ui-paper", className)}>
      <p className="ui-paper-strip"><span>{form}</span>{subject ? <span>{subject}</span> : null}</p>
      <div className="p-4">{children}</div>
    </div>
  );
}

/** The verdict, stamped on a form. */
export function Stamp({ isGood, children }: { isGood: boolean; children: ReactNode }) {
  return <span className={cx("ui-stamp", !isGood && "ui-stamp--bad")}>{children}</span>;
}
