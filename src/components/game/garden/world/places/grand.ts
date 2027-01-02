/** The big things in properties eight to fifteen. They get taller and stranger towards the end. */
import * as THREE from "three";
import { ball, block, box, cylinder, finish, gradient, leaf, merge, noise, pose, rng, tube } from "../geo";

const TAU = Math.PI * 2;
const IVORY = "#ece7da";
const RED = "#b5473a";
const STEEL = "#7f8d95";
const DARK = "#3c4a54";
const TEAL = { color: "#5ff3e4", glow: 1 };
const LAMP = { color: "#ffc766", glow: 1 };
const GOLD = "#f2bd54";

const stone = (x: number, y: number, z: number) => new THREE.Color("#b39f74").lerp(new THREE.Color("#ecdcb4"), noise(x * 2 + y * 1.7, z * 2 + y));
const water = { color: gradient("#4cc6e0", "#e6feff", (x, y, z) => noise(x * 4, y * 2 + z * 4)), glow: 0.4 };

function fall(x: number, top: number, bottom: number, z: number, width: number): THREE.BufferGeometry {
  return finish(new THREE.PlaneGeometry(width, top - bottom, 4, 12), water).translate(x, (top + bottom) / 2, z);
}

function tuft(size: number, tip: string, turn: number): THREE.BufferGeometry {
  return merge(Array.from({ length: 6 }, (_, i) => pose(leaf({ length: size, width: size * 0.34, rise: 0.9, bend: 0.9, base: "#2f8a4f", tip, segments: 3, sway: 0.05, glowTip: 0.25 }), { turn: [0, turn + i * 1.047, 0] })));
}

export function terraces(): THREE.BufferGeometry {
  const steps = [0, 1, 2, 3].flatMap((i) => {
    const [radius, y] = [3.1 - i * 0.68, i * 0.72];
    return [
      finish(new THREE.CylinderGeometry(radius, radius + 0.1, 0.74, 30, 1, false, Math.PI / 2, Math.PI), { color: stone }).rotateY(Math.PI).translate(0, y + 0.37, 0.9),
      finish(new THREE.CylinderGeometry(radius - 0.08, radius - 0.08, 0.06, 30, 1, false, Math.PI / 2, Math.PI), { color: "#6fbf4c" }).rotateY(Math.PI).translate(0, y + 0.76, 0.9),
    ];
  });
  const random = rng(44);
  const plants = Array.from({ length: 26 }, (_, i) => {
    const level = i % 4;
    const a = Math.PI + 0.35 + random() * (Math.PI - 0.7);
    const r = 3.1 - level * 0.68 - 0.34;
    return tuft(0.5 + random() * 0.22, ["#ffd76a", "#ff9a6a", "#a8f07a", "#ffb0d0"][i % 4], random() * 6).translate(Math.cos(a) * r, level * 0.72 + 0.78, 0.9 + Math.sin(a) * r);
  });
  return pose(merge([...steps.map((s) => s.rotateY(Math.PI)), ...plants.map((p) => p.rotateY(Math.PI)), ball(0.3, LAMP, 1).translate(0, 3.5, -0.6)]), { turn: [0, Math.PI, 0], at: [0, 0, 0.6] });
}

export function weatherTower(): THREE.BufferGeometry {
  const cloud = (x: number, y: number, z: number, s: number) => [[0, 0, 0, 0.62], [0.6, -0.08, 0.1, 0.46], [-0.58, -0.1, 0, 0.5], [0.15, 0.3, -0.1, 0.45]].map(([a, b, c, r]) =>
    ball(r * s, { color: gradient("#a9cfe0", "#ffffff", (_x, py) => py + 0.4), glow: 0.3, sway: 0.06 }, 1).translate(x + a * s, y + b * s, z + c * s));
  return merge([
    cylinder(0.3, 0.62, 3.9, { color: IVORY }, 14).translate(0, 1.95, 0), ...[0.9, 1.7, 2.5].map((y) => cylinder(0.52 - y * 0.05, 0.54 - y * 0.05, 0.14, { color: RED }, 14).translate(0, y, 0)),
    finish(new THREE.TorusGeometry(1.25, 0.1, 6, 32).rotateX(Math.PI / 2), TEAL).translate(0, 3.5, 0), ...[0, 1, 2].map((i) => box(2.5, 0.07, 0.07, { color: STEEL }).rotateY(i * 1.047).translate(0, 3.5, 0)),
    ball(0.52, { color: "#8fe9ff", glow: 0.9 }, 2).translate(0, 4.3, 0), ...cloud(-1.3, 4.1, 0.4, 0.95), ...cloud(1.35, 3.1, 0.5, 0.8), ...cloud(0.5, 5.1, -0.3, 0.9),
    ...Array.from({ length: 14 }, (_, i) => box(0.035, 0.34, 0.035, { color: "#bff2ff", glow: 0.9 }).translate(-1.9 + (i % 5) * 0.3, 1.5 + ((i * 7) % 9) * 0.22, 0.4 + (i % 3) * 0.2)),
    pose(box(0.1, 0.8, 0.05, LAMP), { at: [1.4, 2.2, 0.6], turn: [0, 0, 0.5] }), pose(box(0.1, 0.8, 0.05, LAMP), { at: [1.3, 1.6, 0.6], turn: [0, 0, -0.5] }),
  ]);
}

const rockFace = (x: number, y: number, z: number) => new THREE.Color("#5d6470").lerp(new THREE.Color("#b9a98c"), noise(x * 0.9 + y, z * 0.9 - y * 0.6));

/** The deck becomes the top of a floating rock. */
export function islandRock(radius: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius - 0.4, radius * 0.1, radius * 1.15, 30, 9);
  const at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const push = 0.74 + noise(Math.atan2(z, x) * 2.6 + 9, y * 0.8) * 0.5;
    at.setXYZ(i, x * push, y, z * push);
  }
  geo.computeVertexNormals();
  return merge([
    finish(geo.translate(0, -1.6 - radius * 0.57, 0), { color: rockFace }),
    // Water leaves the garden and falls into space.
    ...[0.5, 1.9, 3.2].map((a) => pose(finish(new THREE.PlaneGeometry(1.1, 6.5, 3, 10), { ...water, glow: (_x, y) => Math.max(0, (y + 3.25) / 6.5) * 0.7 }), { at: [Math.cos(a) * (radius + 0.5), -3.3, Math.sin(a) * (radius + 0.5)], turn: [0, Math.PI / 2 - a, 0] })),
  ]);
}

export function skyRocks(): THREE.BufferGeometry {
  const isle = (x: number, y: number, z: number, s: number) => pose(merge([
    finish(new THREE.ConeGeometry(0.9, 1.5, 9, 3).rotateX(Math.PI), { color: rockFace }).translate(0, -0.75, 0), cylinder(0.94, 0.9, 0.16, { color: "#7fd45c" }, 12).translate(0, 0.05, 0),
    tube([[0, 0, 0], [0.1, 0.6, 0], [0, 1.1, 0]], 0.09, { color: "#8a5f4a" }, 6, 5), ball(0.6, { color: gradient("#ff8fb8", "#ffe0c8", (_x, py) => py + 0.5), glow: 0.25, sway: 0.03 }, 1).translate(0, 1.45, 0),
  ]), { at: [x, y, z], scale: s });
  return merge([isle(-1.6, 2.3, 0, 1.05), isle(0.9, 3.9, -0.5, 1.3), isle(2.5, 1.9, 0.3, 0.75), fall(-1.6, 1.9, 0.2, 0.75, 0.36), fall(0.9, 3.6, 0.2, 0.55, 0.42),
    finish(new THREE.CylinderGeometry(1.5, 1.5, 0.06, 24).scale(1.3, 1, 0.5), water).translate(-0.2, 0.2, 0.8)]);
}

export function podRing(): THREE.BufferGeometry {
  return merge([
    finish(new THREE.TorusGeometry(2.3, 0.3, 10, 44), { color: (x, y) => new THREE.Color(Math.floor((Math.atan2(y, x) + 4) * 3.2) % 4 === 0 ? RED : "#f4f1ea") }).translate(0, 2.7, 0),
    finish(new THREE.TorusGeometry(2.3, 0.08, 6, 44), TEAL).translate(0, 2.7, 0.29),
    ...[0, 1, 2].map((i) => box(4.4, 0.1, 0.1, { color: STEEL }).rotateZ(i * 1.047).translate(0, 2.7, 0)),
    ball(0.62, { color: "#9fe9ff", glow: 0.55 }, 2).translate(0, 2.7, 0), ...Array.from({ length: 9 }, (_, i) => tuft(0.5, i % 2 ? "#b8a8ff" : "#8ff0d0", i).translate(Math.cos(i * 0.698) * 1.95, 2.7 + Math.sin(i * 0.698) * 1.95, 0.2)),
    block(1.8, 0.5, 1.2, 0.12, { color: DARK }),
  ]);
}

export function dish(): THREE.BufferGeometry {
  const bowl = new THREE.SphereGeometry(2.1, 26, 7, 0, TAU, 0, 0.95);
  const inside = bowl.clone().scale(-1, 1, 1);
  // The bowl is seen from within, so its surface faces the other way.
  const facing = inside.attributes.normal;
  for (let i = 0; i < facing.count; i++) facing.setXYZ(i, -facing.getX(i), -facing.getY(i), -facing.getZ(i));
  const turned = pose(merge([
    finish(bowl, { color: IVORY }), finish(inside, { color: (x, _y, z) => new THREE.Color(Math.hypot(x, z) % 0.55 < 0.07 ? RED : "#f4f1ea") }),
    tube([[0, 2.0, 0], [0, 0.2, 0]], 0.06, { color: STEEL }, 2, 5), ball(0.24, TEAL, 1).translate(0, 0.1, 0),
  ]), { at: [0, 4.0, 1.1], turn: [-2.25, 0, 0] });
  return merge([turned, cylinder(0.3, 0.6, 2.5, { color: STEEL }, 10).translate(0, 1.25, -0.2), block(2.6, 0.5, 1.8, 0.14, { color: "#55636c" }), ...[-1.1, 1.1].map((x) => ball(0.13, { color: "#ff5f4a", glow: 1 }, 0).translate(x, 0.6, 0.6))]);
}

export function temple(): THREE.BufferGeometry {
  const column = (x: number, z: number, h: number) => [
    cylinder(0.26, 0.32, h, { color: stone }, 10).translate(x, h / 2 + 0.6, z), box(0.76, 0.2, 0.76, { color: "#ddcb9c" }).translate(x, h + 0.68, z),
    cylinder(0.28, 0.3, 0.08, { color: "#8dffd2", glow: 0.9 }, 10).translate(x, h * 0.45 + 0.6, z),
  ];
  return merge([
    ...[0, 1, 2].map((i) => block(6.0 - i * 0.55, 0.24, 2.9 - i * 0.4, 0.06, { color: stone }).translate(0, i * 0.21, 0)),
    ...[-2.1, -1.05, 1.05, 2.1].flatMap((x) => column(x, 0.6, 2.9)), ...column(-2.1, -0.8, 2.9), ...column(2.1, -0.8, 1.6),
    block(5.3, 0.46, 1.9, 0.06, { color: stone }).translate(0, 3.75, 0),
    finish(new THREE.CylinderGeometry(0.05, 2.15, 1.3, 4).rotateY(Math.PI / 4).scale(1.68, 1, 0.66), { color: stone }).translate(0, 4.85, 0),
    ball(0.34, { color: GOLD, glow: 0.9 }, 1).translate(0, 4.55, 0.85),
    // The doorway, with a light that was on when the Bureau arrived.
    box(1.25, 2.5, 0.2, { color: "#2c5a52" }).translate(0, 1.85, -0.7), box(0.9, 2.1, 0.1, { color: "#8dffd2", glow: gradientGlow(0.6, 2.9) }).translate(0, 1.7, -0.56),
    tuft(0.9, "#ffd76a", 1).translate(-2.7, 0.3, 1.2), tuft(0.9, "#8dffd2", 2).translate(2.7, 0.3, 1.2), tuft(0.7, "#a8f07a", 0).translate(2.1, 2.3, -0.8),
  ]);
}

function gradientGlow(low: number, high: number): (x: number, y: number, z: number) => number {
  return (_x, y) => 0.35 + 0.65 * THREE.MathUtils.clamp((y - low) / (high - low), 0, 1);
}

export function farmTower(): THREE.BufferGeometry {
  const floors = 9;
  const parts: THREE.BufferGeometry[] = [block(3.4, 0.5, 2.6, 0.14, { color: DARK }), cylinder(0.34, 0.4, floors * 0.82 + 1, { color: IVORY }, 10).translate(0, (floors * 0.82 + 1) / 2, 0)];
  for (let f = 0; f < floors; f++) {
    const [y, r] = [0.75 + f * 0.82, 1.45 - f * 0.06];
    parts.push(cylinder(r, r, 0.12, { color: f % 3 === 2 ? RED : "#f4f1ea" }, 20).translate(0, y, 0), cylinder(r - 0.06, r - 0.06, 0.05, { color: "#ff9fd6", glow: 0.9 }, 20).translate(0, y - 0.1, 0));
    for (let i = 0; i < 7; i++) parts.push(tuft(0.42, ["#8dffd2", "#c8ff8a", "#ffd76a"][(f + i) % 3], i).translate(Math.cos(i * 0.898 + f) * (r - 0.26), y + 0.06, Math.sin(i * 0.898 + f) * (r - 0.26)));
  }
  return merge([...parts, ball(0.3, { color: "#ff5f4a", glow: 1 }, 1).translate(0, floors * 0.82 + 1.3, 0)]);
}

const leafShade = (x: number, y: number, z: number) => new THREE.Color("#126a78").lerp(new THREE.Color(noise(x * 3, z * 3) > 0.6 ? "#ffc0e2" : "#e86fb4"), THREE.MathUtils.clamp(y * 0.9 + 0.35 + noise(x * 2 + y, z * 2) * 0.35, 0, 1));

/** The reason they recruited you. */
export function worldTree(): THREE.BufferGeometry {
  const random = rng(2121);
  const bark = gradient("#3f3350", "#9c7fa8", (_x, y) => y / 6);
  const crowns: [number, number, number, number][] = [[0, 7.2, 0, 2.1], [-2.2, 6.0, 0.3, 1.5], [2.2, 6.2, 0.2, 1.6], [-1.1, 8.1, -0.5, 1.4], [1.3, 8.3, -0.3, 1.3], [0.2, 5.9, 1.3, 1.2]];
  return merge([
    tube([[0, 0, 0], [0.25, 1.6, 0.1], [-0.2, 3.4, 0], [0.1, 5.4, 0], [0, 6.8, 0]], 0.62, { color: bark }, 18, 9),
    ...Array.from({ length: 7 }, (_, i) => tube([[0, 1.4, 0], [Math.cos(i * 0.9) * 0.8, 0.6, Math.sin(i * 0.9) * 0.8], [Math.cos(i * 0.9) * 2.0, 0.1, Math.sin(i * 0.9) * 1.7]], 0.2, { color: bark }, 8, 6)),
    tube([[0, 3.6, 0], [-1.2, 4.7, 0.2], [-2.2, 5.9, 0.3]], 0.26, { color: bark }, 10, 6), tube([[0, 4.0, 0], [1.2, 5.0, 0.1], [2.2, 6.1, 0.2]], 0.26, { color: bark }, 10, 6),
    // A vein of light runs up the trunk.
    tube([[0.3, 0.2, 0.62], [0.55, 1.6, 0.66], [0.05, 3.2, 0.62], [0.35, 4.8, 0.6], [0.1, 6, 0.5]], 0.075, { color: "#ff8fd0", glow: 1 }, 20, 5),
    ...crowns.flatMap(([x, y, z, r]) => Array.from({ length: 7 }, (_, i) => {
      const a = i * 2.4 + x;
      const [dx, dy, dz] = i === 0 ? [0, 0, 0] : [Math.cos(a) * r * 0.62, (random() - 0.35) * r * 0.55, Math.sin(a) * r * 0.55];
      return ball(r * (i === 0 ? 0.72 : 0.42 + random() * 0.16), { color: leafShade, glow: (_x, py) => THREE.MathUtils.clamp((py - 6.4) / 9, 0, 0.3), sway: 0.03 }, 1).scale(1, 0.78, 1).translate(x + dx, y + dy, z + dz);
    })),
    ...Array.from({ length: 34 }, () => {
      const [x, y, z, r] = crowns[Math.floor(random() * crowns.length)];
      const a = random() * TAU;
      return ball(0.1 + random() * 0.08, { color: random() > 0.5 ? "#ffe9a8" : "#8dffe8", glow: 1, sway: 0.05 }, 0).translate(x + Math.cos(a) * r * 0.95, y - 0.2 - random() * 1.3, z + Math.sin(a) * r * 0.95);
    }),
  ]);
}
