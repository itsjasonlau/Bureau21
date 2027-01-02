import Link from "next/link";
import { cx } from "./cx";

export interface Place {
  name: string;
  href: string;
  /** What you do there, in one line. */
  does: string;
  /** Shown instead of a link while the place is closed to this player. */
  closed?: string;
}

/** Places to go, as lines you can press. The whole line is the link. */
export function PlaceList({ places, className }: { places: readonly Place[]; className?: string }) {
  return (
    <ul className={cx("divide-y divide-edge border-y border-edge", className)}>
      {places.map(({ name, href, does, closed }) => (
        <li key={href}>
          {closed ? (
            <div className="flex min-h-[64px] items-center justify-between gap-4 py-3">
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold text-ink-muted">{name}</span>
                <span className="block text-[14px] text-ink-faint">{does}</span>
              </span>
              <span className="shrink-0 text-[14px] text-warning">{closed}</span>
            </div>
          ) : (
            <Link href={href} className="group flex min-h-[64px] items-center justify-between gap-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold text-ink underline-offset-4 group-hover:text-accent group-hover:underline">{name}</span>
                <span className="block text-[14px] text-ink-muted">{does}</span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-[20px] text-accent transition-transform motion-safe:group-hover:translate-x-1">→</span>
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
