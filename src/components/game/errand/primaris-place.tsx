import type { ReactNode } from "react";
import type { Session } from "next-auth";
import { TopBar, type TopBarPilot } from "@/components/layout/top-bar";
import type { Crumb } from "@/components/ui/breadcrumb";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/page-header";

const TRAIL: readonly Crumb[] = [{ label: "Bridge", href: "/lobby" }, { label: "Primaris", href: "/primaris" }];

interface PrimarisPlaceProps {
  session: Session;
  pilot?: TopBarPilot;
  title: string;
  description: string;
  /** Places between Primaris and this one. */
  under?: readonly Crumb[];
  /** Two columns need the room. */
  isWide?: boolean;
  children: ReactNode;
}

/** The frame every Primaris place stands in. */
export function PrimarisPlace({ session, pilot, title, description, under = [], isWide = false, children }: PrimarisPlaceProps) {
  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className={cx("mx-auto space-y-4", isWide ? "max-w-6xl" : "max-w-4xl")}>
          <PageHeader title={title} description={description} trail={[...TRAIL, ...under]} />
          {children}
        </div>
      </main>
    </>
  );
}
