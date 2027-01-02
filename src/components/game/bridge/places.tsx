import Link from "next/link";
import { HUB_PLACES, PLACE_GROUPS, type PlaceGroup } from "@/lib/bridge/places";
import type { BureauNavLink } from "@/lib/navigation";
import { formatUnlocksIn, getRouteLock } from "@/lib/station-locks";

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

function Place({ place, accountAgeDays }: { place: BureauNavLink; accountAgeDays: number }) {
  const lock = getRouteLock(place.href, accountAgeDays);
  if (lock.locked) {
    return (
      <li className="flex min-h-[44px] flex-col justify-center text-[14px] leading-tight text-ink-muted">
        {place.label}
        <span className="text-warning">{formatUnlocksIn(lock.daysRemaining)}</span>
      </li>
    );
  }
  return (
    <li>
      <Link
        href={place.href}
        className={`flex min-h-[44px] items-center text-[14px] leading-tight text-ink underline-offset-4 transition-colors hover:text-accent hover:underline ${FOCUS}`}
      >
        {place.label}
      </Link>
    </li>
  );
}

function Group({ group, accountAgeDays }: { group: PlaceGroup; accountAgeDays: number }) {
  return (
    <div>
      <h3 className="text-[16px] font-semibold text-ink">{group.name}</h3>
      <ul className="mt-1 grid grid-cols-2 gap-x-4 md:grid-cols-1">
        {group.places.map((place) => (
          <Place key={place.href} place={place} accountAgeDays={accountAgeDays} />
        ))}
      </ul>
    </div>
  );
}

/** Every place in the game, folded away until asked for. */
export function Places({ accountAgeDays, isAdmin }: { accountAgeDays: number; isAdmin: boolean }) {
  const hubs: PlaceGroup = { name: "Districts", places: isAdmin ? [...HUB_PLACES, { href: "/admin", label: "Admin" }] : HUB_PLACES };
  return (
    <nav aria-label="All places">
      <details className="group/places ui-panel overflow-hidden">
        <summary
          className={`flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-4 transition-colors hover:bg-accent/10 [&::-webkit-details-marker]:hidden ${FOCUS}`}
        >
          <h2 className="text-[18px] font-semibold text-ink">All places</h2>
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
        <div className="grid gap-x-8 gap-y-6 border-t border-edge p-4 md:grid-cols-3 lg:grid-cols-6">
          {[...PLACE_GROUPS, hubs].map((group) => (
            <Group key={group.name} group={group} accountAgeDays={accountAgeDays} />
          ))}
        </div>
      </details>
    </nav>
  );
}
