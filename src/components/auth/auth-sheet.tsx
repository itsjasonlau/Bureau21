import type { ReactNode } from "react";
import Link from "next/link";
import { Paper, Stamp } from "@/components/ui/paper";

interface AuthSheetProps {
  form: string;
  subject: string;
  /** False where the sheet already has its own way out. */
  hasBackLink?: boolean;
  children: ReactNode;
}

/** One sheet on an empty desk: the pages a player reaches from an email link. */
export function AuthSheet({ form, subject, hasBackLink = true, children }: AuthSheetProps) {
  return (
    <main className="flex min-h-screen flex-col items-center px-3 pb-10 pt-10 sm:pt-[14vh]">
      <div className="w-full max-w-md">
        <Link href="/" className="font-display mb-4 inline-flex min-h-[44px] items-center text-[18px] font-semibold text-ink">Bureau 21</Link>
        <Paper form={form} subject={subject}>{children}</Paper>
        {hasBackLink ? (
          <Link href="/" className="mt-3 inline-flex min-h-[44px] items-center text-[15px] text-ink-muted underline underline-offset-4 hover:text-ink">Back to sign in</Link>
        ) : null}
      </div>
    </main>
  );
}

// Moving focus to the new heading reads the result out and keeps the keyboard in place.
const focusOnMount = (heading: HTMLHeadingElement | null) => heading?.focus();

interface SheetResultProps {
  title: string;
  stamp?: { text: string; isGood: boolean };
  /** The result of something the player just pressed, rather than the page as it opened. */
  isNew?: boolean;
  children: ReactNode;
}

export function SheetResult({ title, stamp, isNew = false, children }: SheetResultProps) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <h1 tabIndex={isNew ? -1 : undefined} ref={isNew ? focusOnMount : undefined} className="text-[22px] font-semibold leading-tight focus:outline-none">{title}</h1>
        {stamp ? <Stamp isGood={stamp.isGood}>{stamp.text}</Stamp> : null}
      </div>
      <div className="mt-3 space-y-4 text-[16px] leading-relaxed">{children}</div>
    </>
  );
}
