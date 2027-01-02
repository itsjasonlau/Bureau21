/**
 * What you see through the glass: the station's shipyard, hanging in space with
 * a hull on the slip. It belongs to the sky, so it stays in view wherever the
 * camera goes, and it is the way out to the rest of the game.
 */
import * as THREE from "three";
import { ball, block, box, cylinder, finish, merge, pose, rng } from "./geo";
import { createMaterial } from "./materials";

const WINDOW = "#ffbf66";
const TEAL = "#4ff0e0";
const PLATES = ["#d9d2c2", "#c6bfae", "#e6dfd0", "#a8483c", "#b4ada0"];

function ring(): THREE.BufferGeometry[] {
  const random = rng(88);
  const parts: THREE.BufferGeometry[] = [];
  const count = 46;
  for (let i = 0; i < count; i++) {
    const a = 0.25 + (i / count) * 2.5;
    const r = 15;
    const at: [number, number, number] = [Math.cos(a) * r, Math.sin(a) * 1.2 - 1, -Math.sin(a) * r + 6];
    const turn: [number, number, number] = [0, a + Math.PI / 2, 0];
    parts.push(pose(block(1.0, 0.7 + random() * 0.25, 2.1, 0.12, { color: PLATES[Math.floor(random() * PLATES.length)] }), { at, turn }));
    if (i % 2) parts.push(pose(box(0.62, 0.16, 2.2, { color: WINDOW, glow: 1 }), { at: [at[0], at[1] + 0.3, at[2]], turn }));
    if (i % 5 === 0) parts.push(pose(cylinder(0.05, 0.08, 1.8 + random() * 1.6, { color: "#8f9a9c" }, 5), { at: [at[0], at[1] + 1.5, at[2]] }), ball(0.11, { color: "#ff5a48", glow: 1 }, 0).translate(at[0], at[1] + 2.9, at[2]));
  }
  return parts;
}

function dock(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 1.55;
    parts.push(pose(finish(new THREE.TorusGeometry(2.1, 0.2, 6, 20, Math.PI * 1.25).rotateZ(-Math.PI * 0.13), { color: i % 3 === 1 ? "#a8483c" : "#d9d2c2" }), { at: [x, 0, 0], turn: [0, Math.PI / 2, 0] }));
    parts.push(box(0.24, 0.24, 0.24, { color: WINDOW, glow: 1 }).translate(x, 2.15, 0));
  }
  parts.push(box(9.6, 0.3, 0.5, { color: "#7c8b92" }).translate(0, 2.25, 0), box(9.6, 0.22, 0.3, { color: "#b06a3c" }).translate(0, 0.3, -2.1));
  return parts;
}

/** A Clerk class hull, the small ship every player builds first. */
function hull(): THREE.BufferGeometry {
  return merge([
    finish(new THREE.ConeGeometry(0.72, 3.0, 9).rotateZ(-Math.PI / 2).scale(1, 0.62, 1).translate(1.5, 0, 0), { color: "#f0ebdf" }),
    finish(new THREE.CylinderGeometry(0.72, 0.6, 2.0, 9).rotateZ(-Math.PI / 2).scale(1, 0.62, 1).translate(-1.0, 0, 0), { color: "#e0d8c8" }),
    box(0.5, 0.96, 1.5, { color: "#b5473a" }).translate(-0.6, 0, 0),
    box(1.2, 0.1, 3.4, { color: "#cfc8b8" }).translate(-1.3, 0, 0),
    ball(0.3, { color: TEAL, glow: 1 }, 0).scale(1, 0.5, 1).translate(0.3, 0.42, 0),
    cylinder(0.42, 0.34, 0.2, { color: TEAL, glow: 1 }, 10).rotateZ(Math.PI / 2).translate(-2.1, 0, 0),
  ]);
}

export class Outside {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 120);
  private readonly material = createMaterial();
  private readonly yard = new THREE.Group();
  private readonly ship: THREE.Mesh;
  private readonly welder: THREE.Mesh;
  private readonly base = new THREE.Vector3();

  constructor() {
    this.ship = new THREE.Mesh(hull(), this.material);
    this.welder = new THREE.Mesh(ball(0.16, { color: "#d8fbff", glow: 1 }, 0), new THREE.MeshBasicMaterial({ color: "#d8fbff" }));
    this.yard.add(new THREE.Mesh(merge([...ring(), ...dock()]), this.material), this.ship, this.welder);
    this.yard.rotation.set(0.42, -0.5, 0.1);
    this.scene.add(this.yard, new THREE.HemisphereLight("#9fdcff", "#123046", 1.1));
    const sun = new THREE.DirectionalLight("#ffe2b8", 2.1);
    sun.position.set(-4, 8, 6);
    this.scene.add(sun);
    this.camera.position.set(0, 0, 44);
  }

  /** Top left on a wide screen, across the top on a tall one. */
  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(15)) * 44;
    const halfWidth = halfHeight * aspect;
    const wide = aspect > 0.9;
    this.yard.scale.setScalar(wide ? 0.7 : 0.42);
    this.base.set(wide ? -halfWidth * 0.68 : -halfWidth * 0.3, halfHeight * (wide ? 0.66 : 0.72), 0);
    this.yard.position.copy(this.base);
  }

  update(time: number, x: number, z: number): void {
    this.yard.position.set(this.base.x - THREE.MathUtils.clamp(x * 0.02, -1, 1), this.base.y + THREE.MathUtils.clamp(z * 0.02, -1, 1) + Math.sin(time * 0.25) * 0.08, 0);
    this.ship.position.set(0.2, Math.sin(time * 0.4) * 0.07, 0);
    const spot = Math.floor(time * 0.5) % 5;
    this.welder.position.set(-1.6 + spot * 0.8, 0.5, 0.5);
    this.welder.visible = Math.sin(time * 37) + Math.sin(time * 23) > 0.5;
  }

  /** Where the yard sits on screen, from 0 to 1, and how big it is. */
  screenSpot(): { x: number; y: number; reach: number } {
    const p = this.yard.position.clone().project(this.camera);
    return { x: p.x / 2 + 0.5, y: 0.5 - p.y / 2, reach: this.camera.aspect > 0.9 ? 0.16 : 0.2 };
  }

  dispose(): void {
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.material.dispose();
    (this.welder.material as THREE.Material).dispose();
  }
}
