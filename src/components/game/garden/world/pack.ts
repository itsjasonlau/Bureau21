/** Joins many copies of a few models into one, each with its own place, size and colour. */
import * as THREE from "three";

export interface Packed {
  geo: THREE.BufferGeometry;
  x: number;
  y: number;
  z: number;
  turn: number;
  wide: number;
  tall: number;
  /** Multiplies the model's colours. */
  tint: readonly [number, number, number];
  glow: number;
}

type Arrays = Record<"position" | "normal" | "color" | "aGlowSway", Float32Array>;
const PLAIN = ["position", "normal", "color", "aGlowSway"] as const;

/** Written out by hand because a garden has thousands of these. */
function write(out: Arrays, first: number, { geo, x, y, z, turn, wide, tall, tint, glow }: Packed): void {
  const [p, n, c, e] = PLAIN.map((name) => geo.attributes[name].array);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < p.length / 3; i++) {
    const [from, to, extra] = [i * 3, (first + i) * 3, (first + i) * 2];
    out.position[to] = (p[from] * cos + p[from + 2] * sin) * wide + x;
    out.position[to + 1] = p[from + 1] * tall + y;
    out.position[to + 2] = (p[from + 2] * cos - p[from] * sin) * wide + z;
    out.normal[to] = n[from] * cos + n[from + 2] * sin;
    out.normal[to + 1] = n[from + 1];
    out.normal[to + 2] = n[from + 2] * cos - n[from] * sin;
    for (let k = 0; k < 3; k++) out.color[to + k] = c[from + k] * tint[k];
    out.aGlowSway[extra] = e[i * 2] * glow;
    out.aGlowSway[extra + 1] = e[i * 2 + 1];
  }
}

/** Every model needs an index and the attributes that `finish` gives it. */
export function pack(items: readonly Packed[]): THREE.BufferGeometry {
  const corners = items.reduce((sum, { geo }) => sum + geo.attributes.position.count, 0);
  const out: Arrays = { position: new Float32Array(corners * 3), normal: new Float32Array(corners * 3), color: new Float32Array(corners * 3), aGlowSway: new Float32Array(corners * 2) };
  const index = new Uint32Array(items.reduce((sum, { geo }) => sum + (geo.index?.count ?? 0), 0));
  let [corner, entry] = [0, 0];
  for (const item of items) {
    write(out, corner, item);
    for (const i of item.geo.index?.array ?? []) index[entry++] = corner + i;
    corner += item.geo.attributes.position.count;
  }
  const geo = new THREE.BufferGeometry();
  for (const name of PLAIN) geo.setAttribute(name, new THREE.BufferAttribute(out[name], name === "aGlowSway" ? 2 : 3));
  return geo.setIndex(new THREE.BufferAttribute(index, 1));
}
