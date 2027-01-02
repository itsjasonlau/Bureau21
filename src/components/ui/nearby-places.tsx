import { nearbyPlaces } from "@/lib/places";
import { getAccountAgeDays } from "@/lib/station-locks";
import { Panel } from "./panel";
import { PlaceList } from "./place-list";

interface NearbyPlacesProps {
  /** The page this stands on. */
  href: string;
  /** When the pilot was made. Some places open later. */
  since?: Date;
}

/** The other places of the same kind, beside a narrow page. */
export function NearbyPlaces({ href, since }: NearbyPlacesProps) {
  const group = nearbyPlaces(href, since ? getAccountAgeDays(since, new Date()) : Infinity);
  if (!group) return null;
  return (
    <Panel padding="none" as="div" className="px-4 pb-1 pt-4">
      <h2 className="mb-2 text-[18px] font-semibold text-ink">{group.title}</h2>
      <PlaceList places={group.places} className="border-b-0" />
    </Panel>
  );
}
