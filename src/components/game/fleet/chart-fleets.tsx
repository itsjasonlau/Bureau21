import { shipTopSrc } from "@/components/game/fleet/art";
import type { ChartEntry } from "@/components/game/fleet/chart-drawing";
import { SHIPS } from "@/lib/fleet/config";
import { SHIP_KEYS, type FleetView, type IncomingView, type ShipKey } from "@/lib/fleet/types";
import { fleetDistance } from "@/lib/fleet-view/holding-status";
import { pointAlong, toPointList, type ChartLayout, type Point } from "@/lib/fleet-view/map-layout";

const LOOK_AHEAD = 0.02;
/** Places around a holding, in degrees clockwise from up. Besiegers of your land above, your own siege below. */
const ENEMY_POSTS = [-38, 0, 38];
const OWN_POSTS = [142, 180, 218];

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

/** Nose up, centred on 0,0. */
function Sprite({ ship, size, pirate }: { ship: ShipKey; size: number; pirate?: boolean }) {
  return <image href={shipTopSrc(ship, pirate)} x={-size / 2} y={-size / 2} width={size} height={size} />;
}

function FleetInFlight({ entry, fleet, nowMs, size }: { entry: ChartEntry; fleet: FleetView; nowMs: number; size: number }) {
  const distance = fleetDistance(fleet, entry.holding.travelSeconds, nowMs);
  if (distance === null) return null;
  const { route } = entry.plot;
  const [x, y] = pointAlong(route, distance);
  const outbound = fleet.status === "travelling";
  const tone = outbound ? "stroke-accent" : "stroke-ink-muted";
  return (
    <g>
      <polyline points={toPointList(route)} fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className={tone} strokeOpacity="0.16" />
      <polyline points={toPointList(route)} fill="none" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" className={tone} />
      <g transform={`translate(${x} ${y}) rotate(${headingAt(route, distance, outbound)})`}>
        <circle r={size * 0.72} className="fill-[#04090d]/75" />
        <circle r={size * 0.72} fill="none" strokeWidth="1.5" className={tone} />
        <Sprite ship={mainShip(fleet)} size={size} />
      </g>
    </g>
  );
}

/** A rival pilot's mark. Only its size band is known, never the ships, so it is not drawn as one. */
function RaiderMark({ size }: { size: number }) {
  return (
    <path
      d={`M0 ${size * 0.5} L${size * 0.42} ${-size * 0.45} L0 ${-size * 0.2} L${-size * 0.42} ${-size * 0.45} Z`}
      className="fill-danger stroke-[#04090d]"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  );
}

/** Pirates on their way in. Scenery like the raid groups: their mix is not known before the fight. */
function PirateWing({ size }: { size: number }) {
  return (
    <g transform="rotate(180)">
      {[{ ship: "clerk", x: -0.62, y: 0.3, scale: 0.6 }, { ship: "clerk", x: 0.62, y: 0.3, scale: 0.6 }, { ship: "bailiff", x: 0, y: 0, scale: 1 }].map(
        ({ ship, x, y, scale }) => (
          <g key={x} transform={`translate(${x * size} ${y * size})`}>
            <Sprite ship={ship as ShipKey} size={size * scale} pirate />
          </g>
        ),
      )}
    </g>
  );
}

function Raiders({ entry, attack, radius }: { entry: ChartEntry; attack: IncomingView; radius: number }) {
  const [x, y] = entry.plot.mark;
  const isSieging = attack.status === "sieging";
  const reach = radius * (isSieging ? 1.55 : 1.95);
  return (
    <g transform={`translate(${x} ${y})`}>
      {(isSieging ? ENEMY_POSTS : [0]).map((post) => (
        <g key={post} transform={`rotate(${post}) translate(0 ${-reach})`}>
          {isSieging ? null : (
            <line y1={-radius * 0.9} y2={-radius * 0.3} strokeWidth="2" strokeDasharray="2 4" className="stroke-danger" />
          )}
          {attack.isPirates ? <PirateWing size={radius * 1.05} /> : <RaiderMark size={radius * 0.62} />}
        </g>
      ))}
    </g>
  );
}

function OwnSiege({ entry, fleet, radius }: { entry: ChartEntry; fleet: FleetView; radius: number }) {
  const [x, y] = entry.plot.mark;
  return (
    <g transform={`translate(${x} ${y})`}>
      {OWN_POSTS.map((post) => (
        <g key={post} transform={`rotate(${post}) translate(0 ${-radius * 1.5}) rotate(180)`}>
          <Sprite ship={mainShip(fleet)} size={radius * 0.95} />
        </g>
      ))}
    </g>
  );
}

/** Ships on the map: yours in flight and on siege, and whoever is coming for your land. */
export function FleetsOnChart({ chart, entries, fleets, nowMs }: {
  chart: ChartLayout;
  entries: ChartEntry[];
  fleets: FleetView[];
  nowMs: number;
}) {
  const radius = chart.markRadius;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${chart.width} ${chart.height}`} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      {entries.map((entry) => (
        <g key={entry.plot.key}>
          {fleets
            .filter((fleet) => fleet.holdingKey === entry.plot.key)
            .map((fleet) =>
              fleet.status === "sieging" ? (
                <OwnSiege key={fleet.id} entry={entry} fleet={fleet} radius={radius} />
              ) : (
                <FleetInFlight key={fleet.id} entry={entry} fleet={fleet} nowMs={nowMs} size={radius * 1.15} />
              ),
            )}
          {entry.status.attacks[0] ? <Raiders entry={entry} attack={entry.status.attacks[0]} radius={radius} /> : null}
        </g>
      ))}
    </svg>
  );
}
