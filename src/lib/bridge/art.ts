import { SHIP_KEYS, type HoldingKind, type ShipKey } from "@/lib/fleet/types";

export interface FleetArt {
  src: string;
  /** A scene fills the panel. A ship has a clear background and stands at its right edge. */
  fit: "scene" | "ship";
}

const KINDS: readonly HoldingKind[] = ["mine", "dock", "relay", "refinery"];

export const placeArt = (kind: HoldingKind): FleetArt => ({ src: `/game/fleet/places/${kind}.webp`, fit: "scene" });
export const shipArt = (ship: ShipKey): FleetArt => ({ src: `/game/fleet/ships/${ship}.webp`, fit: "ship" });
export const pirateArt = (ship: ShipKey): FleetArt => ({ src: `/game/fleet/ships/${ship}-pirate.webp`, fit: "ship" });

export const ALL_FLEET_ART: readonly FleetArt[] = [
  ...KINDS.map(placeArt), ...SHIP_KEYS.map(shipArt), ...SHIP_KEYS.map(pirateArt),
];
