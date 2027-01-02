import type { ReactNode } from "react";
import type { Crumb } from "@/components/ui/breadcrumb";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/page-header";
import { lobbyLink } from "@/lib/navigation";

/** Side room of the top menu and of every page. */
export const PAGE_EDGE = "px-4 sm:px-6";
/** The one width of the top menu and of every page, so titles start under the menu. */
export const PAGE_WIDTH = "mx-auto w-full max-w-7xl";

const BRIDGE: Crumb = { label: lobbyLink.label, href: lobbyLink.href };

interface PageFrameProps {
  title: string;
  /** One plain sentence on what this place is for. */
  description: string;
  /** Places between the Bridge and this one. */
  under?: readonly Crumb[];
  /** Right of the title. */
  action?: ReactNode;
  /** Stands right of a narrower column, and under it on a small screen. */
  aside?: ReactNode;
  children: ReactNode;
}

/** The frame every page stands in: full width, or a narrower column with something useful beside it. */
export function PageFrame({ title, description, under = [], action, aside, children }: PageFrameProps) {
  return (
    <main className={cx("min-h-screen py-4", PAGE_EDGE)}>
      <div className={cx(PAGE_WIDTH, "space-y-5")}>
        <PageHeader title={title} description={description} trail={[BRIDGE, ...under]}>{action}</PageHeader>
        {aside ? (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-4">{children}</div>
            <aside className="min-w-0 space-y-4 lg:sticky lg:top-20">{aside}</aside>
          </div>
        ) : children}
      </div>
    </main>
  );
}
