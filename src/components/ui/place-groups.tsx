import type { PlaceGroup } from "@/lib/places";
import { PlaceList } from "./place-list";

/** Places under plain headings, two columns on a wide screen. */
export function PlaceGroups({ groups }: { groups: readonly PlaceGroup[] }) {
  return (
    <div className="gap-x-12 md:columns-2">
      {groups.map(({ title, places }) => (
        <section key={title} className="mb-8 break-inside-avoid">
          <h2 className="mb-2 text-[18px] font-semibold text-ink">{title}</h2>
          <PlaceList places={places} />
        </section>
      ))}
    </div>
  );
}
