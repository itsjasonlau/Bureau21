/** Ringmelon, Coilvine, Emberbloom and Starheart. */
import * as THREE from "three";
import type { GrowthStage } from "@/lib/garden/growth";
import { ball, finish, gradient, leaf, merge, pose, tube } from "../geo";
import { sprouts } from "./small";

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = (137.5077 * Math.PI) / 180;

function melonSkin(ripe: boolean) {
  const [light, dark] = ripe ? ["#ffb27a", "#d9432f"] : ["#bfe08a", "#3f8f56"];
  return (x: number, _y: number, z: number) => {
    const stripe = Math.sin(Math.atan2(z, x) * 7);
    return new THREE.Color(stripe > 0.1 ? light : dark);
  };
}

function ringedMelon(radius: number, ripe: boolean): THREE.BufferGeometry[] {
  const body = finish(new THREE.SphereGeometry(radius, 28, 12), { color: melonSkin(ripe), glow: ripe ? 0.16 : 0 }).scale(1, 0.86, 1);
  const ring = new THREE.RingGeometry(radius * 1.28, radius * (ripe ? 1.78 : 1.5), 36, 1).rotateX(-Math.PI / 2);
  const under = ring.clone().translate(0, -0.035, 0);
  const look = { color: ripe ? "#fff0a6" : "#9fd6a8", glow: ripe ? 0.85 : 0.1 };
  const tilt: [number, number, number] = [0.32, 0.5, 0.16];
  return [
    body,
    pose(finish(ring, look), { turn: tilt }),
    pose(finish(under, { color: ripe ? "#e59a4e" : "#5fa377", glow: 0.1 }), { turn: tilt }),
    tube([[0, radius * 0.8, 0], [0.05, radius * 1.05, 0.03], [0.17, radius * 1.18, 0.05]], 0.05, { color: "#2f6b3d" }, 5, 5),
  ];
}

export function ringmelon(stage: GrowthStage): THREE.BufferGeometry {
  if (stage === 0) return sprouts("#5fae5a", "#c8f08a", [[0, 0], [-0.55, 0.45]]);
  const spread = [0, 0.62, 0.95, 1.0][stage];
  const leaves = Array.from({ length: stage === 1 ? 6 : 8 }, (_, i) => pose(
    leaf({ length: spread, width: spread * 0.62, rise: stage === 1 ? 0.85 : 0.5, bend: 0.75, belly: 0.6, base: "#1f6b45", tip: "#63c069", segments: 5 }),
    { turn: [0, i * GOLDEN_ANGLE, 0], at: [0, 0.03, 0] }));
  if (stage === 1) return merge(leaves);
  const radius = stage === 2 ? 0.36 : 0.56;
  return merge([...leaves, ...ringedMelon(radius, stage === 3).map((g) => g.translate(0, radius * 0.9, 0))]);
}

export function coilvine(stage: GrowthStage): THREE.BufferGeometry {
  if (stage === 0) return sprouts("#2f9f8f", "#8fe9ff", [[0, 0], [0.5, 0.4]]);
  const height = [0, 0.75, 1.6, 2.0][stage];
  const turns = [0, 1.5, 3, 3.5][stage];
  const steps = Math.round(turns * 9);
  const at = (t: number, lift = 0): [number, number, number] => {
    const a = t * turns * TAU;
    const r = 0.5 - t * 0.18;
    return [Math.cos(a) * r, 0.05 + t * height + lift, Math.sin(a) * r];
  };
  const sway = (_x: number, y: number) => 0.07 * (y / height) ** 2;
  const coil = Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
  const parts = [
    tube(coil, stage === 1 ? 0.045 : 0.068, { color: gradient("#146b78", "#4fe0d0", (_x, y) => y / height), sway, glow: stage === 3 ? 0.14 : 0.03 }, steps * 3, 6),
    tube([[0, 0, 0], [0.02, height * 0.5, 0.02], [0, height * 1.02, 0]], 0.05, { color: "#0e4f5c", sway }, 6, 5),
  ];
  const leafCount = [0, 5, 11, 13][stage];
  for (let i = 0; i < leafCount; i++) {
    const t = (i + 0.5) / leafCount;
    const a = t * turns * TAU;
    parts.push(pose(leaf({ length: 0.3, width: 0.2, rise: 0.5, bend: 0.9, base: "#137a74", tip: "#62e6c0", segments: 3, sway: 0.03 }), { at: at(t), turn: [0, -a, 0] }));
  }
  if (stage >= 2) {
    const count = stage === 2 ? 8 : 13;
    for (let i = 0; i < count; i++) {
      const [x, y, z] = at((i + 0.9) / (count + 1), -0.16);
      const size = stage === 2 ? 0.075 : 0.135;
      parts.push(ball(size, { color: stage === 2 ? "#a7d977" : gradient("#ff3d8b", "#ffb3d6", (_x, py) => py * 4 + 0.5), glow: stage === 3 ? 0.55 : 0, sway: sway(0, y) }, 1).translate(x * 1.12, y, z * 1.12));
    }
  }
  return merge(parts);
}

function emberFlower(size: number, open: boolean): THREE.BufferGeometry[] {
  const petals = open ? 30 : 9;
  const shades = ["#ffe27a", "#ffae3d", "#ff6a2b", "#e02f2f", "#a81d3a"];
  const parts = Array.from({ length: petals }, (_, i) => {
    const t = i / petals;
    const shade = shades[Math.min(shades.length - 1, Math.floor(t * shades.length))];
    return pose(leaf({
      length: size * (open ? 0.34 + t * 0.72 : 0.5), width: size * (open ? 0.24 + t * 0.26 : 0.34), segments: 4, belly: 0.62, fold: 0.24,
      rise: open ? 1.25 - t * 1.0 : 1.45, bend: open ? -0.25 + t * 0.5 : 0.5,
      base: shades[Math.max(0, shades.indexOf(shade) - 1)], tip: shade, glowTip: open ? 0.5 * (1 - t) + 0.18 : 0.05, sway: 0.02,
    }), { turn: [0, i * GOLDEN_ANGLE, 0], at: [0, 0.03 * (1 - t), 0] });
  });
  if (open) parts.push(ball(size * 0.2, { color: "#fff6c0", glow: 1 }, 1).translate(0, size * 0.14, 0));
  return parts;
}

export function emberbloom(stage: GrowthStage): THREE.BufferGeometry {
  if (stage === 0) return sprouts("#8a5a3a", "#ffb07a", [[0, 0], [-0.5, 0.35], [0.5, 0.35]]);
  const height = [0, 0.35, 0.8, 0.95][stage];
  const parts = [
    tube([[0, 0, 0], [0.05, height * 0.5, 0], [0, height, 0.06]], 0.075, { color: gradient("#3a4a2c", "#7f9a3f", (_x, y) => y / height), sway: (_x, y) => y * 0.03 }, 6, 6),
    ...Array.from({ length: stage === 1 ? 6 : 8 }, (_, i) => pose(
      leaf({ length: 0.5 + stage * 0.14, width: 0.27, rise: 0.75, bend: 0.95, base: "#33492b", tip: "#8fae45", segments: 5 }),
      { turn: [0, i * GOLDEN_ANGLE, 0], at: [0, 0.05 + i * height * 0.05, 0] })),
  ];
  if (stage >= 2) parts.push(...emberFlower(stage === 2 ? 0.62 : 0.98, stage === 3).map((g) => pose(g, { at: [0, height, 0.06], turn: [0.22, 0.3, 0] })));
  return merge(parts);
}

/** A faceted five pointed star with a thick heart. */
function starGem(size: number, look: Parameters<typeof finish>[1]): THREE.BufferGeometry {
  const points: number[] = [];
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 === 0 ? size : size * 0.52;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  });
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % rim.length];
    points.push(...p, ...q, 0, 0, size * 0.42, ...q, ...p, 0, 0, -size * 0.42);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(Array.from({ length: points.length / 3 }, (_, i) => i));
  geo.computeVertexNormals();
  return finish(geo, look);
}

export function starheart(stage: GrowthStage): THREE.BufferGeometry {
  if (stage === 0) return sprouts("#5b8fd0", "#d8f4ff", [[0, 0]]);
  const height = [0, 0.45, 0.95, 1.15][stage];
  const ripe = stage === 3;
  const parts = [
    ...Array.from({ length: stage === 1 ? 7 : 11 }, (_, i) => pose(
      leaf({ length: 0.5 + stage * 0.14 - i * 0.02, width: 0.2, rise: 0.55 + i * 0.05, bend: 0.55, fold: 0.5, base: "#1f4a86", tip: "#9fdcff", segments: 4, glowTip: ripe ? 0.45 : 0.15 }),
      { turn: [0, i * GOLDEN_ANGLE, 0] })),
    ...[0, 1, 2].map((k) => tube(
      [[0, 0, 0], [0.24, height * 0.45, 0], [0.2, height * 0.82, 0], [0.34, height * 1.02, 0]], 0.04,
      { color: gradient("#25599a", "#b5ecff", (_x, y) => y / height), glow: 0.1 }, 8, 5).rotateY((k * TAU) / 3)),
  ];
  if (stage >= 2) {
    const size = stage === 2 ? 0.24 : 0.5;
    parts.push(pose(starGem(size, { color: ripe ? gradient("#7fe9ff", "#ffffff", (_x, _y, z) => Math.abs(z) * 4) : "#7fb5e6", glow: ripe ? 0.8 : 0.1 }), { at: [0, height + size * 0.85, 0], turn: [-0.5, 0.65, 0] }));
  }
  if (ripe) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      parts.push(pose(finish(new THREE.OctahedronGeometry(0.09), { color: "#e6fbff", glow: 1 }), { at: [Math.cos(a) * 0.78, height + 0.15 + (i % 2) * 0.34, Math.sin(a) * 0.78], scale: [0.7, 1.5, 0.7] }));
    }
  }
  return merge(parts);
}

export { starGem };
