/** Small modelling kit: everything in the garden is built from these in code. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export type Paint = THREE.ColorRepresentation | ((x: number, y: number, z: number) => THREE.Color);

export interface Finish {
  color: Paint;
  /** How much of the vertex lights itself, 0 to 1. */
  glow?: number | ((x: number, y: number, z: number) => number);
  /** How far the wind moves it. */
  sway?: number | ((x: number, y: number, z: number) => number);
}

/** Repeatable random numbers, so the garden looks the same on every visit. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gives a geometry the attributes every garden mesh shares. */
export function finish(source: THREE.BufferGeometry, { color, glow = 0, sway = 0 }: Finish): THREE.BufferGeometry {
  const geo = source.index ? source : mergeVertices(source);
  for (const name of Object.keys(geo.attributes)) {
    if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
  }
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const extra = new Float32Array(pos.count * 2);
  const flat = typeof color === "function" ? null : new THREE.Color(color);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const c = flat ?? (color as (x: number, y: number, z: number) => THREE.Color)(x, y, z);
    colors.set([c.r, c.g, c.b], i * 3);
    extra[i * 2] = typeof glow === "function" ? glow(x, y, z) : glow;
    extra[i * 2 + 1] = typeof sway === "function" ? sway(x, y, z) : sway;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aGlowSway", new THREE.BufferAttribute(extra, 2));
  return geo;
}

export function merge(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries([...parts], false);
  if (!merged) throw new Error("Could not merge geometry");
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Sends only the part of a batch that is in use. */
export function send(attribute: THREE.BufferAttribute, used: number): void {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, used * attribute.itemSize);
  attribute.needsUpdate = true;
}

export interface Pose { at?: [number, number, number]; turn?: [number, number, number]; scale?: number | [number, number, number] }

export function pose(geo: THREE.BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Pose): THREE.BufferGeometry {
  const s = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, "YXZ")), s);
  return geo.applyMatrix4(m);
}

export function gradient(from: THREE.ColorRepresentation, to: THREE.ColorRepresentation, t: (x: number, y: number, z: number) => number): Paint {
  const [a, b] = [new THREE.Color(from), new THREE.Color(to)];
  return (x, y, z) => a.clone().lerp(b, THREE.MathUtils.clamp(t(x, y, z), 0, 1));
}

export interface LeafShape {
  length: number;
  width: number;
  /** Angle above the ground it leaves at, in radians. */
  rise: number;
  /** How far it curls over by the tip. */
  bend: number;
  segments?: number;
  /** Where the leaf is widest, 0 base to 1 tip. */
  belly?: number;
  fold?: number;
  base: THREE.ColorRepresentation;
  tip: THREE.ColorRepresentation;
  glowTip?: number;
  sway?: number;
}

/** A curved blade growing along +X from the origin. Leaves, petals and sails are all this. */
export function leaf(shape: LeafShape): THREE.BufferGeometry {
  const { length, width, rise, bend, segments = 5, belly = 0.45, fold = 0.18, glowTip = 0, sway = 0.05 } = shape;
  const points: number[] = [];
  const colors: number[] = [];
  const extra: number[] = [];
  const index: number[] = [];
  const [base, tip] = [new THREE.Color(shape.base), new THREE.Color(shape.tip)];
  let [x, y] = [0, 0];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = rise - bend * t;
    if (i > 0) {
      x += (Math.cos(angle) * length) / segments;
      y += (Math.sin(angle) * length) / segments;
    }
    const swell = t < belly ? Math.sin((t / belly) * Math.PI * 0.5) : Math.cos(((t - belly) / (1 - belly)) * Math.PI * 0.5);
    const half = (width / 2) * Math.max(i === segments ? 0 : 0.12, swell);
    const lift = half * fold * 2;
    const c = base.clone().lerp(tip, t * t * 0.6 + t * 0.4);
    const rib = c.clone().multiplyScalar(0.82);
    points.push(x, y + lift, -half, x, y, 0, x, y + lift, half);
    colors.push(c.r, c.g, c.b, rib.r, rib.g, rib.b, c.r, c.g, c.b);
    for (let k = 0; k < 3; k++) extra.push(glowTip * t * t, sway * t);
    if (i > 0) {
      const o = i * 3;
      index.push(o - 3, o - 2, o, o - 2, o + 1, o, o - 2, o - 1, o + 1, o - 1, o + 2, o + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("aGlowSway", new THREE.Float32BufferAttribute(extra, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // finish() is skipped, so match its attribute order for merging.
  const ordered = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color", "aGlowSway"]) ordered.setAttribute(name, geo.getAttribute(name));
  ordered.setIndex(geo.index);
  return ordered;
}

export function tube(points: readonly [number, number, number][], radius: number, look: Finish, segments = 10, sides = 5): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return finish(new THREE.TubeGeometry(curve, segments, radius, sides, false), look);
}

export function ball(radius: number, look: Finish, detail = 2): THREE.BufferGeometry {
  return finish(new THREE.SphereGeometry(radius, 6 + detail * 4, 4 + detail * 3), look);
}

export function box(w: number, h: number, d: number, look: Finish): THREE.BufferGeometry {
  return finish(new THREE.BoxGeometry(w, h, d), look);
}

export function cylinder(top: number, bottom: number, height: number, look: Finish, sides = 12): THREE.BufferGeometry {
  return finish(new THREE.CylinderGeometry(top, bottom, height, sides), look);
}

/** A box with soft edges, standing on the ground. */
export function block(w: number, h: number, d: number, bevel: number, look: Finish): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const [x, z] = [w / 2 - bevel, d / 2 - bevel];
  shape.moveTo(-x, -d / 2);
  shape.lineTo(x, -d / 2);
  shape.absarc(x, -z, bevel, -Math.PI / 2, 0, false);
  shape.lineTo(w / 2, z);
  shape.absarc(x, z, bevel, 0, Math.PI / 2, false);
  shape.lineTo(-x, d / 2);
  shape.absarc(-x, z, bevel, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w / 2, -z);
  shape.absarc(-x, -z, bevel, Math.PI, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, h - bevel), bevelEnabled: true, bevelThickness: bevel * 0.6, bevelSize: bevel * 0.5, bevelOffset: -bevel * 0.5, bevelSegments: 2, curveSegments: 3,
  });
  geo.rotateX(-Math.PI / 2);
  // Flat faces with rounded corners read better here with their own normals.
  geo.deleteAttribute("uv");
  const own = geo.index ? geo : indexed(geo);
  return finish(own, look);
}

function indexed(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
  return geo;
}

/** Smooth value noise, good enough for grass patches and craters. */
export function noise(x: number, z: number): number {
  const hash = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((f) => f * f * (3 - 2 * f));
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}
