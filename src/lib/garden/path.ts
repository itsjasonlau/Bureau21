/** Walking routes. The pilot keeps to the aisles and bridges and never steps on a bed. */
import {
  BED_PITCH_X, STAND_OFFSET, direction, domeFor, type DomeSpot, type Point,
} from "./layout";

const ARC_STEP = Math.PI / 12;
const WALK_SPEED = 4.2;
const MAX_WALK_SECONDS = 2.2;

export interface Stand extends Point { propertyId: string }

/** Where the pilot stands to work a bed: in the aisle in front of it. */
export function standFor(plotId: string): Stand {
  const propertyId = plotId.slice(0, plotId.lastIndexOf("_"));
  const bed = domeFor(propertyId).beds.find((b) => b.plotId === plotId);
  if (!bed) throw new Error("Unknown bed");
  return { propertyId, x: bed.x, z: bed.z + STAND_OFFSET };
}

/** x of every gap between bed columns, including both outer sides. */
function columnGaps(dome: DomeSpot): number[] {
  return Array.from({ length: dome.cols + 1 }, (_, i) => dome.x + (i - dome.cols / 2) * BED_PITCH_X);
}

function sameAisle(a: Point, b: Point): boolean {
  return Math.abs(a.z - b.z) < 0.01;
}

function routeInside(dome: DomeSpot, from: Point, to: Point): Point[] {
  if (sameAisle(from, to)) return [to];
  const cost = (x: number) => Math.abs(from.x - x) + Math.abs(to.x - x);
  const gap = columnGaps(dome).reduce((best, x) => (cost(x) < cost(best) ? x : best));
  return [{ x: gap, z: from.z }, { x: gap, z: to.z }, to];
}

function angleFrom(dome: DomeSpot, p: Point): number {
  return Math.atan2(-(p.z - dome.z), p.x - dome.x);
}

function onCircle(dome: DomeSpot, angle: number, radius: number): Point {
  const d = direction(angle);
  return { x: dome.x + d.x * radius, z: dome.z + d.z * radius };
}

/** Aisle, then the outer walkway, then the rim facing `door`. */
function routeOut(dome: DomeSpot, from: Point, door: number): Point[] {
  const gaps = columnGaps(dome);
  const sides = [gaps[0], gaps[gaps.length - 1]];
  const sideX = Math.abs(from.x - sides[0]) < Math.abs(from.x - sides[1]) ? sides[0] : sides[1];
  const side = { x: sideX, z: from.z };
  const start = angleFrom(dome, side);
  const turn = Math.atan2(Math.sin(door - start), Math.cos(door - start));
  const steps = Math.max(1, Math.ceil(Math.abs(turn) / ARC_STEP));
  const walk = Math.max(dome.walkRadius, Math.hypot(side.x - dome.x, side.z - dome.z));
  const arc = Array.from({ length: steps + 1 }, (_, i) => onCircle(dome, start + (turn * i) / steps, walk));
  return [side, ...arc, onCircle(dome, door, dome.radius)];
}

function chainToRoot(propertyId: string): string[] {
  const chain: string[] = [];
  for (let id: string | null = propertyId; id; id = domeFor(id).parentId) chain.push(id);
  return chain;
}

/** Domes to pass through, first and last included. */
export function domeRoute(fromId: string, toId: string): string[] {
  const up = chainToRoot(fromId);
  const down = chainToRoot(toId);
  const shared = up.find((id) => down.includes(id));
  if (!shared) throw new Error("Domes are not connected");
  return [...up.slice(0, up.indexOf(shared) + 1), ...down.slice(0, down.indexOf(shared)).reverse()];
}

function crossing(dome: DomeSpot, entry: number, exit: number): Point[] {
  const turn = Math.atan2(Math.sin(exit - entry), Math.cos(exit - entry));
  const steps = Math.max(1, Math.ceil(Math.abs(turn) / ARC_STEP));
  const arc = Array.from({ length: steps + 1 }, (_, i) => onCircle(dome, entry + (turn * i) / steps, dome.walkRadius));
  return [onCircle(dome, entry, dome.radius), ...arc, onCircle(dome, exit, dome.radius)];
}

/** Every corner of the walk from `from` to `to`, with `from` left out. */
export function walkRoute(from: Stand, to: Stand): Point[] {
  if (from.propertyId === to.propertyId) return routeInside(domeFor(from.propertyId), from, to);
  const domes = domeRoute(from.propertyId, to.propertyId).map(domeFor);
  const last = domes[domes.length - 1];
  const middle = domes.slice(1, -1).flatMap((dome, i) =>
    crossing(dome, angleFrom(dome, domes[i]), angleFrom(dome, domes[i + 2])));
  const arrive = routeOut(last, to, angleFrom(last, domes[domes.length - 2])).reverse();
  return [...routeOut(domes[0], from, angleFrom(domes[0], domes[1])), ...middle, ...arrive, to];
}

export function routeLength(from: Point, route: readonly Point[]): number {
  return route.reduce((sum, p, i) => {
    const prev = i === 0 ? from : route[i - 1];
    return sum + Math.hypot(p.x - prev.x, p.z - prev.z);
  }, 0);
}

/** Long walks go faster, so planting never feels like waiting. */
export function walkSpeed(length: number): number {
  return Math.max(WALK_SPEED, length / MAX_WALK_SECONDS);
}

