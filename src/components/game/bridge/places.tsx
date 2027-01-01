import Link from "next/link";
import { HUB_PLACES, PLACE_GROUPS, type PlaceGroup } from "@/lib/bridge/places";
import type { BureauNavLink } from "@/lib/navigation";
import { formatUnlocksIn, getRouteLock } from "@/lib/station-locks";

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";
const PREVIEW = 3;

function Place({ place, accountAgeDays }: { place: BureauNavLink; accountAgeDays: number }) {
  const lock = getRouteLock(place.href, accountAgeDays);
  if (lock.locked) {
    return (
      <li className="flex min-h-[44px] flex-col justify-center px-2 text-[13px] leading-tight text-ink-muted">
        {place.label}
        <span className="text-[12px] text-warning">{formatUnlocksIn(lock.daysRemaining)}</span>
      </li>
    );
  }
  return (
    <li>
      <Link
        href={place.href}
        className={`flex min-h-[44px] items-center rounded-control px-2 text-[13px] leading-tight text-ink transition-colors hover:bg-accent/10 hover:text-accent ${FOCUS}`}
      >
        {place.label}
      </Link>
    </li>
  );
}

function Group({ group, accountAgeDays }: { group: PlaceGroup; accountAgeDays: number }) {
  const preview = group.places.slice(0, PREVIEW).map((place) => place.label).join(", ");
  return (
    <details name="places" className="group/places">
      <summary
        className={`flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-4 py-2 transition-colors hover:bg-accent/10 [&::-webkit-details-marker]:hidden ${FOCUS}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{group.name}</span>
          <span className="block truncate text-[12px] text-ink-muted group-open/places:hidden">{preview}</span>
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="h-3 w-3 shrink-0 text-ink-muted transition-transform group-open/places:rotate-180 motion-reduce:transition-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path d="M2 4.5 6 8.5 10 4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <ul className="grid grid-cols-2 gap-x-2 px-2 pb-2 md:max-lg:grid-cols-4">
        {group.places.map((place) => (
          <Place key={place.href} place={place} accountAgeDays={accountAgeDays} />
        ))}
      </ul>
    </details>
  );
}

/** Every place in the game behind five names. One group is open at a time. */
export function Places({ accountAgeDays, isAdmin }: { accountAgeDays: number; isAdmin: boolean }) {
  const hubs = isAdmin ? [...HUB_PLACES, { href: "/admin", label: "Admin" }] : HUB_PLACES;
  return (
    <nav aria-labelledby="places-title" className="ui-panel overflow-hidden">
      <h2 id="places-title" className="flex min-h-[52px] items-center px-4 font-display text-sm uppercase tracking-[0.06em] text-ink">
        Go to
      </h2>
      <div className="divide-y divide-edge border-t border-edge">
        {PLACE_GROUPS.map((group) => (
          <Group key={group.name} group={group} accountAgeDays={accountAgeDays} />
        ))}
        <p className="flex flex-wrap items-center gap-x-4 px-4 text-[13px] text-ink-muted">
          Whole districts:
          {hubs.map((hub) => (
            <Link key={hub.href} href={hub.href} className={`inline-flex min-h-[44px] items-center font-semibold text-accent underline underline-offset-4 ${FOCUS}`}>
              {hub.label}
            </Link>
          ))}
        </p>
      </div>
    </nav>
  );
}
