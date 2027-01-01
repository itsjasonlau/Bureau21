import Image from "next/image";
import type { HoldingKind, ShipKey } from "@/lib/fleet/types";

const ROOT = "/game/fleet";

export const SECTOR_BACKDROP = `${ROOT}/sector-backdrop.webp`;
export const STATION_TOP = `${ROOT}/station-top.webp`;

export const shipTopSrc = (ship: ShipKey, pirate = false) => `${ROOT}/ships/${ship}${pirate ? "-pirate" : ""}-top.webp`;

const SHIP_ART = { width: 1024, height: 640 };
const PLACE_ART = { width: 1536, height: 864 };
const TOP_SIZE = 256;

interface ShipArtProps {
  ship: ShipKey;
  pirate?: boolean;
  /** Width the art is shown at, for picking the right file size. */
  sizes: string;
  className?: string;
  eager?: boolean;
}

/** A ship in full, on nothing. Always beside its name, so it has no text of its own. */
export function ShipArt({ ship, pirate = false, sizes, className = "", eager = false }: ShipArtProps) {
  return (
    <Image
      src={`${ROOT}/ships/${ship}${pirate ? "-pirate" : ""}.webp`}
      alt=""
      {...SHIP_ART}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      draggable={false}
      className={`object-contain ${className}`}
    />
  );
}

/** A ship from above, nose up. Each fills its own frame, so the caller sets the scale between classes. */
export function ShipTop({ ship, pirate, sizes = "40px", className = "h-8 w-8" }: {
  ship: ShipKey;
  pirate?: boolean;
  sizes?: string;
  className?: string;
}) {
  return (
    <Image
      src={shipTopSrc(ship, pirate)}
      alt=""
      width={TOP_SIZE}
      height={TOP_SIZE}
      sizes={sizes}
      draggable={false}
      className={`object-contain ${className}`}
    />
  );
}

/** A ship from above in a dark well, for rows and tables. The well keeps it readable in Daylight. */
export function ShipBadge({ ship, className = "h-9 w-9", isDim = false }: { ship: ShipKey; className?: string; isDim?: boolean }) {
  return (
    <span aria-hidden="true" className={`inline-block shrink-0 rounded-chip bg-[#071118] p-0.5 ring-1 ring-edge ${className}`}>
      <ShipTop ship={ship} className={`h-full w-full ${isDim ? "opacity-35" : ""}`} />
    </span>
  );
}

export function PlaceArt({ kind, sizes, className = "" }: { kind: HoldingKind; sizes: string; className?: string }) {
  return (
    <Image src={`${ROOT}/places/${kind}.webp`} alt="" {...PLACE_ART} sizes={sizes} draggable={false} className={`object-cover ${className}`} />
  );
}
