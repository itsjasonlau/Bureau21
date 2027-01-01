import type { ShipKey } from "@/lib/fleet/types";

/*
 * Plan views, nose up, drawn for this game from office tools: the Clerk is a
 * pen nib, the Bailiff a rubber stamp, the Inspector a pair of callipers.
 */
const HULL: Record<ShipKey, string> = {
  clerk:
    "M24 5 34 27C34 33 30 37 28 43H20C18 37 14 33 14 27ZM23 16V27.2A3 3 0 1 0 25 27.2V16Z",
  bailiff:
    "M2 20 10 9H38L46 20V28H36L34 41H27V37H21V41H14L12 28H2ZM19 16V22H29V16Z",
  inspector:
    "M18 1 22 4V21H26V4L30 1V23L32 31V39L36 46H29L27.5 43H20.5L19 46H12L16 39V31L18 23ZM22.5 28V37H25.5V28Z",
};

export function ShipMark({ ship, className = "h-6 w-6" }: { ship: ShipKey; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={className} fill="currentColor" fillRule="evenodd">
      <path d={HULL[ship]} />
    </svg>
  );
}

/** The same outline as line work, for the slipway drawing. */
export function ShipBlueprint({ ship, className }: { ship: ShipKey; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={className} fillRule="evenodd">
      <path
        d={HULL[ship]}
        fill="currentColor"
        fillOpacity={0.16}
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
