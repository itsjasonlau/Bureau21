import type { ChartEntry } from "@/components/game/fleet/chart-drawing";
import { ShipMark } from "@/components/game/fleet/ship-mark";
import { SHIPS } from "@/lib/fleet/config";
import { SHIP_KEYS, type FleetView, type ShipKey } from "@/lib/fleet/types";
import { fleetDistance } from "@/lib/fleet-view/holding-status";
import { pointAlong, toPointList, type Point } from "@/lib/fleet-view/map-layout";

const LOOK_AHEAD = 0.02;

/** The type that makes up most of the fleet's tonnage. */
export function mainShip(fleet: FleetView): ShipKey {
  const tons = (key: ShipKey) => fleet.ships[key] * SHIPS[key].tons;
  return SHIP_KEYS.reduce((best, key) => (tons(key) > tons(best) ? key : best));
}

function headingAt(route: readonly Point[], distance: number, outbound: boolean): number {
  const [x1, y1] = pointAlong(route, distance - LOOK_AHEAD);
  const [x2, y2] = pointAlong(route, distance + LOOK_AHEAD);
  const degrees = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90;
  return outbound ? degrees : degrees + 180;
}

/** The player's moving fleets, each on its route from the station. */
export function FleetsOnChart({ entries, fleets, nowMs, size }: {
  entries: ChartEntry[];
  fleets: FleetView[];
  nowMs: number;
  size: number;
}) {
  return fleets.map((fleet) => {
    const entry = entries.find((e) => e.plot.key === fleet.holdingKey);
    const distance = entry ? fleetDistance(fleet, entry.holding.travelSeconds, nowMs) : null;
    if (!entry || distance === null) return null;
    const route = entry.plot.route;
    const [x, y] = pointAlong(route, distance);
    const outbound = fleet.status === "travelling";
    return (
      <g key={fleet.id} className={outbound ? "stroke-accent text-accent" : "stroke-ink-muted text-ink-muted"}>
        <polyline points={toPointList(route)} fill="none" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
        <g transform={`translate(${x} ${y}) rotate(${headingAt(route, distance, outbound)})`}>
          <circle r={size * 0.72} className="fill-backdrop" strokeWidth="1.5" />
          <svg x={-size / 2} y={-size / 2} width={size} height={size} stroke="none">
            <ShipMark ship={mainShip(fleet)} className="" />
          </svg>
        </g>
      </g>
    );
  });
}
