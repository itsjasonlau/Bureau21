import type { ReactNode } from "react";
import { cx } from "./cx";

interface PaperProps {
  /** Printed along the top: what the sheet is for. */
  subject?: string;
  className?: string;
  children: ReactNode;
}

/** A sheet of Bureau paperwork: results, notices and empty states. */
export function Paper({ subject, className, children }: PaperProps) {
  return (
    <div className={cx("ui-paper", className)}>
      {subject ? <p className="ui-paper-strip">{subject}</p> : null}
      <div className="p-4">{children}</div>
    </div>
  );
}

/** The verdict, stamped on a form. */
export function Stamp({ isGood, children }: { isGood: boolean; children: ReactNode }) {
  return <span className={cx("ui-stamp", !isGood && "ui-stamp--bad")}>{children}</span>;
}
