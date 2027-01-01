/** The big things in the first seven properties. Each is about 4 to 6 units tall and faces +Z. */
import * as THREE from "three";
import { ball, block, box, cylinder, finish, gradient, leaf, merge, noise, pose, rng, tube } from "../geo";

const IVORY = "#ece7da";
const RED = "#b5473a";
const STEEL = "#6f7f88";
const DARK = "#3c4a54";
const TEAL = { color: "#5ff3e4", glow: 1 };
const LAMP = { color: "#ffc766", glow: 1 };
const COPPER = "#b9703f";

/** Yellow and black bars along +X. */
function hazard(width: number, height: number, depth: number): THREE.BufferGeometry {
  const count = Math.round(width / 0.24);
  return merge(Array.from({ length: count }, (_, i) => box(width / count, height, depth, { color: i % 2 ? "#2b2f33" : "#f0b53a" }).translate((i - (count - 1) / 2) * (width / count), 0, 0)));
}

function wheel(radius: number, color: string): THREE.BufferGeometry {
  return merge([
    finish(new THREE.TorusGeometry(radius, radius * 0.16, 6, 18), { color }),
    ...[0, 1].map((i) => box(radius * 2, radius * 0.18, radius * 0.14, { color }).rotateZ(i * 1.571 + 0.4)),
  ]);
}

function vine(points: [number, number, number][], seed: number): THREE.BufferGeometry {
  const random = rng(seed);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return merge([
    tube(points, 0.05, { color: "#3f8a4c" }, 12, 4),
    ...Array.from({ length: points.length * 4 }, () => {
      const at = curve.getPoint(random());
      return pose(leaf({ length: 0.34, width: 0.2, rise: random() - 0.2, bend: 0.7, base: "#2f8a4f", tip: "#a8e05f", segments: 2, sway: 0.05 }), { at: [at.x, at.y, at.z], turn: [0, random() * 6.28, 0] });
    }),
  ]);
}

/** Two ivory tanks, red pumps and too many pipes. */
export function waterWorks(): THREE.BufferGeometry {
  const tank = (x: number, h: number, band: string) => [
    cylinder(0.62, 0.62, h, { color: gradient("#cfc8b8", IVORY, (_x, y) => y / h + 0.5) }, 16).translate(x, h / 2 + 0.3, 0),
    finish(new THREE.SphereGeometry(0.62, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), { color: IVORY }).translate(x, h + 0.3, 0),
    cylinder(0.65, 0.65, 0.26, { color: band }, 16).translate(x, h * 0.72 + 0.3, 0),
    box(0.16, h * 0.55, 0.06, TEAL).translate(x, h * 0.4 + 0.3, 0.62),
  ];
  return merge([
    block(3.1, 0.34, 1.6, 0.12, { color: STEEL }), pose(hazard(2.9, 0.16, 0.05), { at: [0, 0.18, 0.81] }),
    ...tank(-0.75, 2.5, RED), ...tank(0.7, 1.8, "#f0b53a"),
    tube([[-0.75, 3.1, 0], [-0.75, 3.5, 0], [0.1, 3.6, 0], [0.7, 3.0, 0], [0.7, 2.4, 0]], 0.1, { color: RED }, 16, 7),
    tube([[1.3, 0.3, 0.3], [1.6, 0.9, 0.3], [1.3, 1.5, 0.2]], 0.09, { color: COPPER }, 10, 7),
    pose(wheel(0.26, RED), { at: [0.0, 1.35, 0.5] }), cylinder(0.07, 0.07, 0.6, { color: COPPER }, 6).translate(0, 1.05, 0.4),
  ]);
}

export function brokenGlasshouse(): THREE.BufferGeometry {
  const rust = gradient("#7a4a33", "#c98a5a", (_x, y) => y / 4);
  const arch = (z: number, whole: boolean) => tube(
    [[-2, 0, z], [-2, 2.1, z], [-1.2, 3.3, z], [0, 3.9, z], ...(whole ? [[1.2, 3.3, z], [2, 2.1, z], [2, 0, z]] : [[0.7, 3.75, z]]) as [number, number, number][]], 0.075, { color: rust }, 18, 5);
  const pane = (x: number, y: number, z: number, tilt: number) => pose(box(0.95, 1.0, 0.03, { color: "#bff2ea", glow: 0.28 }), { at: [x, y, z], turn: [0, 0, tilt] });
  return merge([
    arch(-0.9, true), arch(0.1, false), arch(0.95, true),
    ...[-2, 2].flatMap((x) => [0.9, 2.1].map((y) => box(0.07, 0.07, 1.9, { color: rust }).translate(x, y, 0))),
    box(0.08, 0.08, 1.9, { color: rust }).translate(0, 3.9, 0),
    pane(-1.4, 0.7, -0.9, 0), pane(-0.4, 0.7, -0.9, 0), pane(0.6, 0.72, -0.9, 0.05), pane(-1.4, 1.8, -0.9, 0), pane(-0.4, 1.8, -0.9, 0), pane(1.45, 1.75, -0.9, -0.1), pane(0.1, 2.85, -0.9, 0.04),
    vine([[-2, 0, 0.95], [-1.95, 1.8, 1.0], [-1.1, 3.3, 1.05], [0.2, 3.95, 1]], 3), vine([[2, 0, -0.9], [2.05, 1.9, -0.85], [1.2, 3.3, -0.8], [0.9, 2.5, -0.6]], 8), vine([[0.7, 3.75, 0.1], [0.75, 2.9, 0.15], [0.6, 2.1, 0.1]], 12),
  ]);
}

export function waterTower(): THREE.BufferGeometry {
  const wood = (x: number, _y: number, z: number) => new THREE.Color(Math.sin(Math.atan2(z, x) * 14) > 0 ? "#b9793f" : "#a3663a");
  return merge([
    ...[[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].map(([x, z]) => tube([[x * 1.25, 0, z * 1.25], [x, 2, z]], 0.08, { color: STEEL }, 4, 5)),
    ...[0.8, 1.5].flatMap((y) => [-1, 1].map((s) => box(1.7, 0.06, 0.06, { color: STEEL }).translate(0, y, s * 0.85))),
    cylinder(1.12, 1.2, 1.7, { color: wood }, 24).translate(0, 2.9, 0),
    ...[2.35, 3.4].map((y) => cylinder(1.2, 1.22, 0.1, { color: DARK }, 20).translate(0, y, 0)),
    finish(new THREE.ConeGeometry(1.4, 0.95, 18), { color: RED }).translate(0, 4.22, 0), ball(0.12, LAMP, 0).translate(0, 4.75, 0),
    // Washing line of lamps down to the roof vents.
    tube([[0.6, 3.6, 0.8], [1.6, 2.6, 1], [2.5, 2.2, 0.7]], 0.02, { color: DARK }, 10, 3),
    ...[0.2, 0.45, 0.7, 0.92].map((t) => ball(0.09, LAMP, 0).translate(0.6 + t * 1.9, 3.5 - Math.sin(t * 1.5) * 1.35, 0.85)),
    block(0.8, 1.1, 0.8, 0.08, { color: "#c9ccc8" }).translate(2.4, 0, 0.5), cylinder(0.3, 0.3, 0.12, { color: DARK }, 10).translate(2.4, 1.15, 0.5),
    box(0.08, 1.1, 0.08, { color: STEEL }).translate(2.5, 1.7, 0.5),
  ]);
}

/** A tower block under the rooftop, with the lights on. */
export function building(radius: number): THREE.BufferGeometry {
  const wide = radius * 1.28;
  const random = rng(Math.round(radius * 10));
  const windows: THREE.BufferGeometry[] = [];
  const floors = 6;
  for (let f = 0; f < floors; f++) {
    for (let side = 0; side < 8; side++) {
      const angle = (side / 8) * Math.PI * 2 + Math.PI / 8;
      const reach = (wide / 2) * 1.0;
      for (const along of [-0.3, 0, 0.3]) {
        if (random() < 0.3) continue;
        const [x, z] = [Math.cos(angle) * reach - Math.sin(angle) * along * wide * 0.3, Math.sin(angle) * reach + Math.cos(angle) * along * wide * 0.3];
        windows.push(pose(box(wide * 0.07, 0.62, 0.1, random() > 0.75 ? TEAL : LAMP), { at: [x, -2.3 - f * 1.25, z], turn: [0, Math.PI / 2 - angle, 0] }));
      }
    }
  }
  return merge([
    finish(new THREE.CylinderGeometry(wide * 0.54, wide * 0.54, floors * 1.25 + 0.6, 8).translate(0, -1.6 - floors * 0.625, 0), { color: (_x, y) => new THREE.Color(Math.sin(y * 5) > 0.9 ? RED : "#8e999d") }),
    ...windows, cylinder(wide * 0.3, wide * 0.16, 1.4, { color: DARK }, 8).translate(0, -10, 0),
  ]);
}

export function turbine(): THREE.BufferGeometry {
  return merge([
    block(3.8, 3.7, 0.9, 0.16, { color: gradient("#5f6f78", "#93a2a8", (_x, y) => y / 3.6) }).translate(0, 0, -0.5),
    finish(new THREE.TorusGeometry(1.32, 0.2, 8, 30), { color: RED }).translate(0, 2.0, 0.02),
    finish(new THREE.CircleGeometry(1.25, 26), { color: "#17333a", glow: 0.1 }).translate(0, 2.0, -0.02),
    ...Array.from({ length: 7 }, (_, i) => pose(box(0.34, 1.15, 0.07, { color: IVORY }).translate(0, 0.62, 0), { at: [0, 2, 0.06], turn: [0, 0.35, (i / 7) * Math.PI * 2] })),
    ball(0.28, TEAL, 1).translate(0, 2, 0.14), pose(hazard(3.5, 0.22, 0.06), { at: [0, 0.26, 0.0] }),
    ...[-1.75, 1.75].map((x) => tube([[x, 0, 0.3], [x, 2.6, 0.35], [x * 1.05, 3.9, -0.1], [x * 0.6, 4.2, -0.5]], 0.19, { color: COPPER }, 14, 8)),
    ...[0.9, 2.2].flatMap((y) => [-1.75, 1.75].map((x) => cylinder(0.25, 0.25, 0.14, { color: IVORY }, 10).translate(x, y, 0.32))),
  ]);
}

export function containers(): THREE.BufferGeometry {
  const unit = (x: number, y: number, z: number, color: string, turn = 0) => pose(merge([
    finish(new THREE.BoxGeometry(2.5, 1.12, 1.15, 20, 1, 1), { color: (bx: number) => new THREE.Color(color).multiplyScalar(Math.sin(bx * 16) > 0 ? 1 : 0.84) }),
    ...[-0.56, 0.56].map((py) => box(2.56, 0.1, 1.2, { color: DARK }).translate(0, py, 0)),
    box(0.5, 0.32, 0.04, { color: IVORY }).translate(-0.6, 0.1, 0.6),
  ]), { at: [x, y + 0.62, z], turn: [0, turn, 0] });
  return merge([
    unit(-0.7, 0, 0, RED, 0.05), unit(1.9, 0, 0.1, "#2f8f86", -0.06), unit(0.2, 1.2, -0.05, IVORY, 0.03), unit(-1.1, 2.4, 0, "#d99a3a", -0.08),
    // A small gantry crane holding the next one.
    ...[-2.4, 3.2].map((x) => tube([[x, 0, -0.9], [x, 4.6, -0.9]], 0.1, { color: "#f0b53a" }, 2, 5)), box(6, 0.24, 0.3, { color: "#f0b53a" }).translate(0.4, 4.6, -0.9),
    box(0.5, 0.3, 0.6, { color: DARK }).translate(1.8, 4.4, -0.8), box(0.03, 1.5, 0.03, { color: DARK }).translate(1.8, 3.5, -0.6), pose(hazard(1.1, 0.2, 0.3), { at: [1.8, 2.75, -0.6] }),
  ]);
}

export function waterWheel(): THREE.BufferGeometry {
  const water = { color: gradient("#3fb9d8", "#c8fbff", (x, y, z) => noise(x * 3, z * 3 + y * 2)), glow: 0.35 };
  return merge([
    // Mill house
    block(1.9, 2.0, 1.5, 0.1, { color: IVORY }).translate(1.0, 0, -0.3),
    finish(new THREE.CylinderGeometry(0.1, 1.5, 1.2, 4).rotateY(Math.PI / 4).scale(1.1, 1, 0.95), { color: RED }).translate(1.0, 2.6, -0.3),
    box(0.45, 0.5, 0.05, LAMP).translate(1.35, 1.2, 0.5), box(0.5, 0.95, 0.05, { color: COPPER }).translate(0.7, 0.5, 0.5),
    // Wheel
    ...[-0.24, 0.24].map((z) => finish(new THREE.TorusGeometry(1.35, 0.09, 5, 28), { color: "#9a5f37" }).translate(-0.95, 1.5, 0.3 + z)),
    ...Array.from({ length: 10 }, (_, i) => pose(merge([box(0.1, 1.35, 0.08, { color: "#9a5f37" }).translate(0, 0.68, 0), box(0.4, 0.08, 0.66, { color: "#c98a52" }).translate(0, 1.38, 0)]), { at: [-0.95, 1.5, 0.3], turn: [0, 0, (i / 10) * Math.PI * 2] })),
    cylinder(0.16, 0.16, 1.1, { color: DARK }, 8).rotateX(Math.PI / 2).translate(-0.95, 1.5, 0.3),
    // Race and pool
    tube([[-3.2, 3.2, -0.3], [-2.2, 3.1, 0], [-1.3, 2.95, 0.3]], 0.2, { color: "#9a5f37" }, 8, 6),
    finish(new THREE.PlaneGeometry(0.5, 2.7, 3, 8).rotateY(-0.5), water).translate(-2.2, 1.6, 0.45),
    finish(new THREE.CylinderGeometry(1.75, 1.75, 0.06, 26).scale(1, 1, 0.62), water).translate(-1.2, 0.2, 0.8),
    ...Array.from({ length: 11 }, (_, i) => pose(finish(new THREE.DodecahedronGeometry(0.27), { color: i % 2 ? "#a9aca8" : "#8b9094" }), { at: [-1.2 + Math.cos(i * 0.571) * 1.85, 0.2, 0.8 + Math.sin(i * 0.571) * 1.16], scale: [1.2, 0.8, 1] })),
  ]);
}

export function vaultDoor(): THREE.BufferGeometry {
  return merge([
    block(5.0, 3.9, 0.8, 0.2, { color: gradient("#55636c", "#8b9aa2", (_x, y) => y / 3.9) }).translate(0, 0, -0.5),
    pose(hazard(4.7, 0.24, 0.07), { at: [0, 0.22, -0.06] }),
    cylinder(1.62, 1.62, 0.34, { color: "#aab6bb" }, 32).rotateX(Math.PI / 2).translate(0, 2.05, 0),
    finish(new THREE.TorusGeometry(1.62, 0.15, 8, 36), { color: RED }).translate(0, 2.05, 0.12),
    finish(new THREE.TorusGeometry(1.08, 0.05, 5, 32), TEAL).translate(0, 2.05, 0.19),
    ...Array.from({ length: 8 }, (_, i) => pose(cylinder(0.11, 0.11, 0.2, { color: "#e8d9a8" }, 8).rotateX(Math.PI / 2), { at: [Math.cos(i * 0.785) * 1.34, 2.05 + Math.sin(i * 0.785) * 1.34, 0.2] })),
    pose(wheel(0.62, "#f0b53a"), { at: [0, 2.05, 0.42] }), cylinder(0.14, 0.14, 0.4, { color: DARK }, 8).rotateX(Math.PI / 2).translate(0, 2.05, 0.3),
    ...[-2.1, 2.1].map((x) => ball(0.17, LAMP, 1).translate(x, 3.4, 0)),
  ]);
}
