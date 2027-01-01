/** The station parts: dome decks, bridges and the market's landing pad. */
import * as THREE from "three";
import { BED_PITCH_X, BED_PITCH_Z, BRIDGE_LENGTH, STAND_OFFSET, type DomeSpot, type Point } from "@/lib/garden/layout";
import type { Theme } from "./themes";
import { block, box, cylinder, finish, merge, noise, pose, rng, type Finish } from "./geo";

const TAU = Math.PI * 2;
const COPPER = "#b06a3c";
const WINDOW = "#ffbf66";
const TEAL = "#4ff0e0";

function wedge(inner: number, outer: number, top: number, bottom: number, from: number, to: number, taper: number, look: Finish): THREE.BufferGeometry {
  const points: number[] = [];
  const corner = (angle: number, r: number, y: number) => [Math.cos(angle) * r, y, Math.sin(angle) * r];
  const [a, b] = [from, to];
  const quads = [
    [corner(a, inner, top), corner(b, inner, top), corner(b, outer, top), corner(a, outer, top)],
    [corner(a, outer, top), corner(b, outer, top), corner(b, outer - taper, bottom), corner(a, outer - taper, bottom)],
    [corner(b, inner, top), corner(a, inner, top), corner(a, inner, bottom), corner(b, inner, bottom)],
    [corner(a, inner, top), corner(a, outer, top), corner(a, outer - taper, bottom), corner(a, inner, bottom)],
    [corner(b, outer, top), corner(b, inner, top), corner(b, inner, bottom), corner(b, outer - taper, bottom)],
  ];
  for (const [p, q, r, s] of quads) points.push(...p, ...q, ...r, ...p, ...r, ...s);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geo.computeVertexNormals();
  geo.setIndex(Array.from({ length: points.length / 3 }, (_, i) => i));
  return finish(geo, look);
}

/** Yellow and black, for the edges where you should mind your step. */
function stripes(radius: number, mid: number, width: number): THREE.BufferGeometry {
  const count = 7;
  return pose(merge(Array.from({ length: count }, (_, i) => box((width / count) * 1.02, 0.3, 0.06, { color: i % 2 ? "#2b2f33" : "#f0b53a" })
    .translate((i - (count - 1) / 2) * (width / count), 0, 0))), { at: [Math.cos(mid) * (radius + 0.34), -0.12, Math.sin(mid) * (radius + 0.34)], turn: [0, Math.PI / 2 - mid, 0] });
}

export function deckGeometry(radius: number, seed: number, theme: Theme): THREE.BufferGeometry {
  const random = rng(seed);
  const plates = Math.round(radius * 2.6);
  const gap = 0.012;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < plates; i++) {
    const [from, to] = [(i / plates) * TAU + gap, ((i + 1) / plates) * TAU - gap];
    const mid = (from + to) / 2;
    const color = theme.plates[Math.floor(random() * theme.plates.length)];
    if (i % 6 === 2) parts.push(stripes(radius, mid, ((to - from) * radius) * 0.92));
    parts.push(wedge(radius - 0.55, radius + 0.35, 0.34, -0.5, from, to, 0.04, { color }));
    parts.push(wedge(radius - 0.9, radius + 0.24, -0.5, -1.35, from, to, 0.28, { color: "#4a5a66" }));
    parts.push(wedge(radius - 1.6, radius - 0.1, -1.35, -2.3, from, to, 0.9, { color: random() > 0.8 ? "#7c3a30" : "#8f9a9c" }));
    if (random() > 0.25) {
      parts.push(pose(box(0.62, 0.34, 0.1, { color: WINDOW, glow: 1 }), { at: [Math.cos(mid) * (radius + 0.16), -0.92, Math.sin(mid) * (radius + 0.16)], turn: [0, Math.PI / 2 - mid, 0] }));
    }
    if (i % 4 === 0) {
      parts.push(pose(cylinder(0.07, 0.09, 0.42, { color: COPPER }, 6), { at: [Math.cos(mid) * (radius - 0.08), 0.5, Math.sin(mid) * (radius - 0.08)] }));
      parts.push(pose(cylinder(0.1, 0.1, 0.12, { color: TEAL, glow: 1 }, 6), { at: [Math.cos(mid) * (radius - 0.08), 0.76, Math.sin(mid) * (radius - 0.08)] }));
    }
  }
  parts.push(finish(new THREE.TorusGeometry(radius - 0.62, 0.09, 5, 64).rotateX(Math.PI / 2).translate(0, 0.3, 0), { color: COPPER }));
  // Two service pipes run round the outside, with a valve here and there.
  for (const [y, size, color] of [[-0.62, 0.1, "#b5473a"], [-1.28, 0.13, "#e4ddcd"]] as const) {
    parts.push(finish(new THREE.TorusGeometry(radius + 0.3, size, 5, 56).rotateX(Math.PI / 2).translate(0, y, 0), { color }));
  }
  for (let i = 0; i < 5; i++) {
    const a = 0.4 + (i / 5) * TAU;
    parts.push(pose(finish(new THREE.TorusGeometry(0.24, 0.05, 5, 12), { color: "#f0b53a" }), { at: [Math.cos(a) * (radius + 0.5), -0.62, Math.sin(a) * (radius + 0.5)], turn: [0, Math.PI / 2 - a, 0] }));
  }
  if (theme.under) { parts.push(theme.under(radius)); return merge(parts); }
  parts.push(finish(new THREE.CylinderGeometry(radius - 1.2, radius * 0.42, 1.6, 32, 1).translate(0, -3, 0), { color: "#5d6c75" }));
  parts.push(finish(new THREE.CylinderGeometry(radius * 0.3, radius * 0.12, 1.3, 20, 1).translate(0, -4.3, 0), { color: TEAL, glow: 0.9 }));
  return merge(parts);
}

/** Grass, paler near the paths, with the ground gently uneven away from the beds. */
export function groundGeometry(dome: DomeSpot, theme: Theme): THREE.BufferGeometry {
  const radius = dome.radius - 0.5;
  const geo = new THREE.RingGeometry(0.01, radius, 56, Math.round(radius * 2.2)).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const calm = dome.walkRadius + 0.5;
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const d = Math.hypot(x, z);
    const away = THREE.MathUtils.smoothstep(d, calm, calm + 1) * THREE.MathUtils.smoothstep(radius - d, 0, 0.5);
    pos.setY(i, 0.06 + away * (0.1 + noise(x * 0.7 + dome.tier * 9, z * 0.7) * 0.42));
  }
  geo.computeVertexNormals();
  const [deep, fresh, mint] = theme.ground.map((c) => new THREE.Color(c));
  return finish(geo, {
    color: (x, _y, z) => {
      const patch = noise((x + dome.x) * 0.45, (z + dome.z) * 0.45);
      const fine = noise(x * 2.4, z * 2.4);
      return deep.clone().lerp(fresh, patch * 0.8 + fine * 0.25).lerp(mint, Math.max(0, patch - 0.62) * 1.6);
    },
  });
}

/** Stepping stones along every aisle and round the walkway. */
export function pathGeometry(dome: DomeSpot): THREE.BufferGeometry {
  const random = rng(dome.tier * 77);
  const stones: THREE.BufferGeometry[] = [];
  const shades = ["#f0dfbd", "#e2cda6", "#f6e9cf", "#d9c6a8"];
  const stone = (x: number, z: number) => stones.push(pose(
    cylinder(0.34 + random() * 0.1, 0.4, 0.1, { color: shades[Math.floor(random() * shades.length)] }, 7),
    { at: [x, 0.1, z], turn: [0, random() * 3, 0], scale: [1.15, 1, 0.82] }));
  const width = (dome.cols * BED_PITCH_X) / 2;
  for (let row = 0; row < dome.rows; row++) {
    const z = (row - (dome.rows - 1) / 2) * BED_PITCH_Z + STAND_OFFSET;
    for (let x = -width; x <= width; x += 0.86) stone(x + random() * 0.12, z + (random() - 0.5) * 0.16);
  }
  const around = Math.round((dome.walkRadius * TAU) / 0.95);
  for (let i = 0; i < around; i++) {
    const a = (i / around) * TAU;
    stone(Math.cos(a) * dome.walkRadius, Math.sin(a) * dome.walkRadius);
  }
  return merge(stones);
}

export function bridgeBetween(a: DomeSpot, b: { x: number; z: number; radius: number }): THREE.BufferGeometry {
  const length = BRIDGE_LENGTH + 1.3;
  const parts = [
    block(length, 0.22, 1.9, 0.08, { color: "#d8d0c0" }).translate(0, 0.14, 0),
    box(length, 0.5, 1.5, { color: "#4a5a66" }).translate(0, -0.2, 0),
  ];
  for (const side of [-0.92, 0.92]) {
    parts.push(box(length, 0.07, 0.07, { color: COPPER }).translate(0, 0.86, side));
    for (let i = 0; i < 4; i++) parts.push(box(0.07, 0.6, 0.07, { color: "#e8e2d3" }).translate((i / 3 - 0.5) * (length - 0.3), 0.58, side));
    parts.push(box(length * 0.9, 0.06, 0.06, { color: TEAL, glow: 1 }).translate(0, 0.38, side));
  }
  const angle = Math.atan2(-(b.z - a.z), b.x - a.x);
  const reach = a.radius + BRIDGE_LENGTH / 2;
  return pose(merge(parts), { at: [a.x + Math.cos(angle) * reach, 0, a.z - Math.sin(angle) * reach], turn: [0, angle, 0] });
}

export function padGeometry(radius: number): THREE.BufferGeometry {
  const parts = [
    cylinder(radius, radius * 0.92, 0.5, { color: "#d9d2c2" }, 8).translate(0, -0.05, 0),
    cylinder(radius * 0.92, radius * 0.35, 1.5, { color: "#5d6c75" }, 8).translate(0, -1.05, 0),
    finish(new THREE.RingGeometry(radius * 0.72, radius * 0.8, 8).rotateX(-Math.PI / 2).translate(0, 0.215, 0), { color: "#b5473a" }),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    parts.push(pose(cylinder(0.1, 0.12, 0.22, { color: i % 2 ? TEAL : WINDOW, glow: 1 }, 6), { at: [Math.cos(a) * radius * 0.9, 0.3, Math.sin(a) * radius * 0.9] }));
  }
  return merge(parts);
}

/** The market shuttle, drawn as a small cousin of the station's own ships. */
export function shuttleGeometry(): THREE.BufferGeometry {
  const hull = (x: number, _y: number, z: number) => new THREE.Color(Math.abs(x + 0.1) < 0.24 ? "#b5473a" : noise(x * 3, z * 4) > 0.55 ? "#f3eee2" : "#ddd5c5");
  const body = finish(new THREE.CapsuleGeometry(0.72, 1.9, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.8, 1), { color: hull });
  const parts = [
    body.translate(0, 1.02, 0),
    finish(new THREE.SphereGeometry(0.5, 14, 8).scale(1.1, 0.6, 0.85), { color: "#7ff3ea", glow: 0.7 }).translate(1.1, 1.3, 0),
    box(1.5, 0.12, 2.9, { color: "#cfc8b8" }).translate(-0.55, 0.92, 0),
    box(0.75, 0.9, 0.1, { color: "#b5473a" }).translate(-1.35, 1.75, 0),
    box(0.95, 0.62, 0.06, { color: WINDOW, glow: 0.9 }).translate(-0.1, 0.98, 0.74),
    pose(box(1.0, 0.06, 1.2, { color: "#8f9a9c" }), { at: [-0.1, 0.48, 1.2], turn: [0.48, 0, 0] }),
  ];
  for (const side of [-1, 1]) {
    parts.push(pose(cylinder(0.24, 0.3, 1.0, { color: "#8f9a9c" }, 10), { at: [-1.0, 0.92, side * 1.38], turn: [0, 0, Math.PI / 2] }));
    parts.push(pose(cylinder(0.2, 0.2, 0.1, { color: TEAL, glow: 1 }, 10), { at: [-1.52, 0.92, side * 1.38], turn: [0, 0, Math.PI / 2] }));
    parts.push(box(0.1, 0.5, 0.1, { color: "#4a5a66" }).translate(0.7, 0.42, side * 0.5), box(0.1, 0.5, 0.1, { color: "#4a5a66" }).translate(-0.9, 0.42, side * 0.5));
  }
  return merge(parts);
}

/** Points along the rim that face a bridge, kept free of planting. */
export function bridgeAngles(dome: DomeSpot, neighbours: readonly Point[]): number[] {
  return neighbours.map((n) => Math.atan2(n.z - dome.z, n.x - dome.x));
}
