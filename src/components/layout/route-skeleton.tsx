import { PAGE_EDGE, PAGE_WIDTH } from "@/components/layout/page-frame";
import { TopBarFrame } from "@/components/layout/top-bar-frame";
import { cx } from "@/components/ui/cx";
import { Skeleton } from "@/components/ui/skeleton";

type SkeletonLayout = "hub" | "stack" | "grid";

interface RouteSkeletonProps {
  /** Announced to screen readers, e.g. "Battle". */
  label: string;
  layout?: SkeletonLayout;
  /** Has no effect. Every page has the same width. */
  maxWidth?: string;
}

function Card({ className = "h-28" }: { className?: string }) {
  return (
    <div className="ui-panel p-4">
      <Skeleton className="h-3 w-24" />
      <Skeleton className={`mt-3 w-full ${className}`} />
    </div>
  );
}

/**
 * Route-level loading state. It renders the real header and mobile tab bar
 * (no data needed) so navigation chrome never disappears while a page loads.
 */
export function RouteSkeleton({ label, layout = "stack" }: RouteSkeletonProps) {
  return (
    <>
      <TopBarFrame
        isAdmin={false}
        quicklinks={[]}
        pilotSlot={<Skeleton className="hidden h-8 w-24 sm:block" />}
      />
      <main className={cx("min-h-screen py-4", PAGE_EDGE)}>
        <p role="status" aria-live="polite" className="sr-only">
          Loading {label}…
        </p>
        <div aria-hidden="true" className={cx(PAGE_WIDTH, "space-y-5")}>
          <div className="pt-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-4 h-8 w-2/3 max-w-[15rem]" />
            <Skeleton className="mt-3 h-4 w-full max-w-md" />
          </div>
          {layout === "hub" ? (
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
              <div className="space-y-3">
                <Card className="h-40" />
                <Card />
              </div>
              <Card className="h-64" />
            </div>
          ) : null}
          {layout === "grid" ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Card key={i} className="h-24" />
              ))}
            </div>
          ) : null}
          {layout === "stack" ? (
            <>
              <Card />
              <Card className="h-20" />
              <Card className="h-36" />
            </>
          ) : null}
        </div>
      </main>
    </>
  );
}
