/**
 * Where everything stands in the garden. One glass dome per property, each one
 * joined by a bridge to a dome that came before it, so the garden grows
 * outwards from the first dome. Pure and deterministic: the same property is
 * always in the same place.
 */
import { PROPERTIES } from "@/lib/hydroponics/config";

export interface Point { x: number; z: number }

export interface BedSpot extends Point { plotId: string; row: number; col: number }

export interface DomeSpot extends Point {
  propertyId: string;
  tier: number;
  radius: number;
  /** Radius of the walkway that circles the beds. */
  walkRadius: number;
  cols: number;
  rows: number;
  /** World positions. */
  beds: BedSpot[];
  /** Grid cells the last row leaves free, for a bit of greenery. */
  spareCells: Point[];
  parentId: string | null;
}

export const BED_SIZE = 2.7;
export const BED_PITCH_X = 3.1;
export const BED_PITCH_Z = 3.9;
export const BRIDGE_LENGTH = 2.8;
/** How far in front of a bed's centre the pilot stands. */
export const STAND_OFFSET = BED_PITCH_Z / 2;
/** Camera heading. "Up the screen" is the direction away from it. */
export const CAMERA_YAW = (38 * Math.PI) / 180;
export const PAD_RADIUS = 3.4;

const HOME_RADIUS = 7.8;
const WALK_MARGIN = 0.9;
const RIM_MARGIN = 3.1;
const ANGLE_STEPS = 72;
const OVERLAP_SLACK = 0.02;

/** Angle on the ground plane for a direction given in screen terms (0 = right, 90 = up). */
export function screenAngle(degrees: number): number {
  return (degrees * Math.PI) / 180 + CAMERA_YAW;
}

/** Ground direction for an angle. Positive angles turn away from the camera. */
export function direction(angle: number): Point {
  return { x: Math.cos(angle), z: -Math.sin(angle) };
}

export function gridFor(count: number): { cols: number; rows: number } {
  if (count <= 3) return { cols: count, rows: 1 };
  const cols = Math.ceil(Math.sqrt(count * 1.1));
  return { cols, rows: Math.ceil(count / cols) };
}

function cell(index: number, cols: number, rows: number): Point & { row: number; col: number } {
  const col = index % cols;
  const row = Math.floor(index / cols);
  return { col, row, x: (col - (cols - 1) / 2) * BED_PITCH_X, z: (row - (rows - 1) / 2) * BED_PITCH_Z };
}

function bedCorner(cols: number, rows: number): number {
  const halfWidth = ((cols - 1) * BED_PITCH_X + BED_SIZE) / 2;
  const halfDepth = ((rows - 1) * BED_PITCH_Z + BED_SIZE) / 2;
  return Math.hypot(halfWidth, halfDepth);
}

/** The landing pad where the market shuttle waits, beside the first dome. */
export const MARKET_PAD: Point = (() => {
  const dir = direction(screenAngle(92));
  const distance = HOME_RADIUS + BRIDGE_LENGTH + PAD_RADIUS;
  return { x: dir.x * distance, z: dir.z * distance };
})();

function isFree(at: Point, radius: number, placed: readonly DomeSpot[]): boolean {
  const clear = (x: number, z: number, r: number) =>
    Math.hypot(at.x - x, at.z - z) >= radius + r + BRIDGE_LENGTH - OVERLAP_SLACK;
  return clear(MARKET_PAD.x, MARKET_PAD.z, PAD_RADIUS) && placed.every((d) => clear(d.x, d.z, d.radius));
}

function findPlace(radius: number, placed: readonly DomeSpot[]): Point & { parentId: string | null } {
  if (placed.length === 0) return { x: 0, z: 0, parentId: null };
  const first = screenAngle(-10);
  let best: (Point & { parentId: string; score: number }) | null = null;
  for (const parent of placed) {
    const reach = parent.radius + radius + BRIDGE_LENGTH;
    for (let step = 0; step < ANGLE_STEPS; step++) {
      const dir = direction(first + (step * 2 * Math.PI) / ANGLE_STEPS);
      const at = { x: parent.x + dir.x * reach, z: parent.z + dir.z * reach };
      // Closest to the middle wins; the small step term settles ties the same way every time.
      const score = Math.hypot(at.x, at.z) + step * 0.01;
      if ((!best || score < best.score) && isFree(at, radius, placed)) best = { ...at, parentId: parent.propertyId, score };
    }
  }
  if (!best) throw new Error("No room for the next dome");
  return { x: best.x, z: best.z, parentId: best.parentId };
}

function buildLayout(): DomeSpot[] {
  return PROPERTIES.reduce<DomeSpot[]>((placed, def) => {
    const { cols, rows } = gridFor(def.plotCount);
    const corner = bedCorner(cols, rows);
    const radius = def.tier === 1 ? HOME_RADIUS : corner + RIM_MARGIN;
    const at = findPlace(radius, placed);
    const cells = Array.from({ length: cols * rows }, (_, i) => {
      const c = cell(i, cols, rows);
      return { ...c, x: at.x + c.x, z: at.z + c.z };
    });
    return [...placed, {
      propertyId: def.id, tier: def.tier, x: at.x, z: at.z, parentId: at.parentId,
      radius, walkRadius: corner + WALK_MARGIN, cols, rows,
      beds: cells.slice(0, def.plotCount).map((c, i) => ({ ...c, plotId: `${def.id}_${i}` })),
      spareCells: cells.slice(def.plotCount).map(({ x, z }) => ({ x, z })),
    }];
  }, []);
}

export const DOMES: readonly DomeSpot[] = buildLayout();
const BY_ID: ReadonlyMap<string, DomeSpot> = new Map(DOMES.map((d) => [d.propertyId, d]));

export function domeFor(propertyId: string): DomeSpot {
  const dome = BY_ID.get(propertyId);
  if (!dome) throw new Error("Unknown dome");
  return dome;
}

/** The next dome to buy: the lowest tier the player does not own yet. */
export function nextDome(ownedIds: readonly string[]): DomeSpot | null {
  return DOMES.find((d) => !ownedIds.includes(d.propertyId)) ?? null;
}

export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

/** The area the camera may look at: every dome shown, plus the market pad. */
export function gardenBounds(domes: readonly DomeSpot[]): Bounds {
  return domes.reduce<Bounds>((b, d) => ({
    minX: Math.min(b.minX, d.x - d.radius), maxX: Math.max(b.maxX, d.x + d.radius),
    minZ: Math.min(b.minZ, d.z - d.radius), maxZ: Math.max(b.maxZ, d.z + d.radius),
  }), {
    minX: MARKET_PAD.x - PAD_RADIUS, maxX: MARKET_PAD.x + PAD_RADIUS,
    minZ: MARKET_PAD.z - PAD_RADIUS, maxZ: MARKET_PAD.z + PAD_RADIUS,
  });
}
