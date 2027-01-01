/** A whole dome, planting included, as one light model. Used in place of the real one when it is far away on a slow device. */
import * as THREE from "three";
import { GREEN_KINDS, greenModel, type Green, type GreenKind } from "./greenery";
import { merge } from "./geo";
import { pack } from "./pack";
import { simplify } from "./simplify";

const BODY_CELL = 0.3;
const GROUND_CELL = 0.9;
const GREEN_CELL: Record<GreenKind, number> = { grass: 0.13, flower: 0.08, puff: 0.42, bush: 0.26, spire: 0.14, rock: 0.3, cap: 0.14 };
/** One clump in this many, drawn larger, so a far lawn still looks planted. */
const THIN_OUT: Partial<Record<GreenKind, number>> = { grass: 4, flower: 3 };
const THIN_SCALE = 1.7;

const LIFT = 0.12;

export interface Tints { ground: THREE.Color; leaves: THREE.Color; petals: THREE.Color }

const small = new Map<GreenKind, THREE.BufferGeometry>();
function smallGreen(kind: GreenKind): THREE.BufferGeometry {
  const ready = small.get(kind) ?? simplify(greenModel(kind), GREEN_CELL[kind]);
  small.set(kind, ready);
  return ready;
}

function tint(geo: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const colors = geo.attributes.color.array;
  for (let i = 0; i < colors.length; i += 3) { colors[i] *= color.r; colors[i + 1] *= color.g; colors[i + 2] *= color.b; }
  return geo;
}

/** All the planting of a dome as one model. */
export function farPlanting(greens: readonly Green[], tints: Tints): THREE.BufferGeometry {
  const kept = GREEN_KINDS.flatMap((kind) => greens.filter((g) => g.kind === kind).filter((_, i) => i % (THIN_OUT[kind] ?? 1) === 0));
  return pack(kept.map(({ kind, x, z, turn, scale, shade }) => {
    const size = scale * (THIN_OUT[kind] ? THIN_SCALE : 1);
    const bright = 0.82 + shade * 0.36;
    const { r, g, b } = kind === "flower" ? tints.petals : tints.leaves;
    return { geo: smallGreen(kind), x, y: LIFT, z, turn, wide: size, tall: size, tint: [r * bright, g * bright, b * bright], glow: 1 };
  }));
}

/** One piece of work at a time, so a slow device never stops for long: each built thing, then the planting, then the ground. */
export function* buildFarDome(solids: readonly THREE.BufferGeometry[], ground: THREE.BufferGeometry, greens: readonly Green[], tints: Tints): Generator<null, THREE.BufferGeometry> {
  const parts: THREE.BufferGeometry[] = [];
  for (const solid of solids) {
    parts.push(simplify(solid, BODY_CELL));
    yield null;
  }
  parts.push(farPlanting(greens, tints));
  yield null;
  return merge([...parts, tint(simplify(ground, GROUND_CELL), tints.ground)]);
}

export function disposeFarGreens(): void {
  small.forEach((g) => g.dispose());
  small.clear();
}
