import type { Metadata } from "next";
import Link from "next/link";
import { StatusScreen } from "@/components/layout/status-screen";
import { actionButtonClass } from "@/components/ui/action-button";

export const metadata: Metadata = {
  title: "Page not found | Bureau 21",
};

export default function NotFound() {
  return (
    <StatusScreen
      form="Notice 404"
      title="There is nothing here"
      actions={
        <>
          <Link href="/lobby" className={actionButtonClass({ variant: "primary" })}>
            Back to the Bridge
          </Link>
          <Link href="/primaris" className={actionButtonClass()}>
            Primaris
          </Link>
        </>
      }
    >
      <p>The link may be old, or typed wrong.</p>
    </StatusScreen>
  );
}
