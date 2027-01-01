/** Hired staff: round hovering helpers that drift from bed to bed in the dome they look after. */
import * as THREE from "three";
import type { StaffMember } from "@/lib/hydroponics/types";
import { domeFor, type Point } from "@/lib/garden/layout";
import { ball, box, cylinder, finish, merge, pose, rng } from "./geo";
import { createMaterial } from "./materials";

const COLORS: Record<StaffMember["role"], string> = { gardener: "#6fcf5f", harvester: "#ffb03d", botanist: "#55d6e8", security: "#ff7a5c" };
const HOVER = 1.55;
const SPEED = 1.5;

function helper(role: StaffMember["role"]): THREE.BufferGeometry {
  const color = COLORS[role];
  const parts = [
    ball(0.36, { color: "#f4efe3" }, 2).scale(1, 0.86, 1),
    finish(new THREE.TorusGeometry(0.37, 0.06, 6, 20).rotateX(Math.PI / 2), { color }),
    finish(new THREE.SphereGeometry(0.22, 12, 8), { color: "#17313c" }).scale(1, 0.8, 0.5).translate(0, 0.05, 0.27),
    ball(0.055, { color: "#8ffcff", glow: 1 }, 0).translate(-0.08, 0.07, 0.38),
    ball(0.055, { color: "#8ffcff", glow: 1 }, 0).translate(0.08, 0.07, 0.38),
    cylinder(0.16, 0.09, 0.12, { color: "#7fe9ff", glow: 0.9 }, 10).translate(0, -0.36, 0),
  ];
  if (role === "gardener") parts.push(pose(leafCap(color), { at: [0, 0.3, 0] }));
  if (role === "botanist") parts.push(pose(finish(new THREE.TorusGeometry(0.15, 0.03, 5, 14), { color }), { at: [0.33, 0.28, 0.2] }), cylinder(0.02, 0.02, 0.25, { color }, 5).translate(0.33, 0.08, 0.2));
  if (role === "harvester") parts.push(box(0.5, 0.2, 0.3, { color: "#a8683c" }).translate(0, -0.28, 0.32));
  if (role === "security") parts.push(cylinder(0.02, 0.02, 0.34, { color: "#f4efe3" }, 5).translate(0, 0.42, 0), ball(0.06, { color, glow: 1 }, 0).translate(0, 0.6, 0));
  return merge(parts);
}

function leafCap(color: string): THREE.BufferGeometry {
  return merge([0, 1].map((i) => pose(finish(new THREE.SphereGeometry(0.16, 8, 5).scale(1.1, 0.25, 0.5), { color }), { at: [i ? 0.13 : -0.13, 0.1, 0], turn: [0, 0, i ? 0.5 : -0.5] })));
}

interface Helper { mesh: THREE.Mesh; home: string; at: THREE.Vector2; to: Point; wait: number; random: () => number; phase: number }

export class Robots {
  readonly group = new THREE.Group();
  private readonly helpers = new Map<string, Helper>();
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  private readonly material = createMaterial();

  /** Unassigned helpers wait on the charging pads at `dock`. */
  sync(staff: readonly StaffMember[], dock: Point): void {
    const ids = new Set(staff.map((s) => s.id));
    for (const [id, h] of this.helpers) {
      if (!ids.has(id)) { this.group.remove(h.mesh); this.helpers.delete(id); }
    }
    let parked = 0;
    staff.forEach((s, i) => {
      const home = s.assignedPropertyId ?? "dock";
      const known = this.helpers.get(s.id);
      const slot = { x: dock.x + ((parked % 3) - 1) * 0.6, z: dock.z + 0.1 + Math.floor(parked / 3) * 0.5 };
      if (home === "dock") parked++;
      if (known) {
        if (known.home !== home) { known.home = home; known.wait = 0; }
        if (home === "dock") known.to = slot;
        return;
      }
      const geometry = this.shapes.get(s.role) ?? helper(s.role);
      this.shapes.set(s.role, geometry);
      const mesh = new THREE.Mesh(geometry, this.material);
      mesh.castShadow = false;
      const start = home === "dock" ? slot : domeFor(home).beds[i % domeFor(home).beds.length];
      this.helpers.set(s.id, { mesh, home, at: new THREE.Vector2(start.x, start.z), to: start, wait: i * 0.7, random: rng(i * 31 + 7), phase: i * 1.9 });
      this.group.add(mesh);
    });
  }

  update(dt: number, time: number): void {
    for (const h of this.helpers.values()) {
      const [dx, dz] = [h.to.x - h.at.x, h.to.z - h.at.y];
      const distance = Math.hypot(dx, dz);
      if (distance > 0.05) {
        const step = Math.min(distance, dt * SPEED * Math.min(1, 0.35 + distance));
        h.at.x += (dx / distance) * step;
        h.at.y += (dz / distance) * step;
        const facing = Math.atan2(dx, dz);
        h.mesh.rotation.y += Math.atan2(Math.sin(facing - h.mesh.rotation.y), Math.cos(facing - h.mesh.rotation.y)) * Math.min(1, dt * 5);
      } else if (h.home !== "dock") {
        h.wait -= dt;
        if (h.wait <= 0) {
          const { beds } = domeFor(h.home);
          const bed = beds[Math.floor(h.random() * beds.length)];
          h.to = { x: bed.x + (h.random() - 0.5) * 1.2, z: bed.z + 1.35 };
          h.wait = 2 + h.random() * 3.5;
        }
      }
      const lift = h.home === "dock" && distance < 0.1 ? 0.95 : HOVER;
      h.mesh.position.set(h.at.x, lift + Math.sin(time * 2 + h.phase) * 0.09, h.at.y);
    }
  }

  dispose(): void {
    this.shapes.forEach((g) => g.dispose());
    this.material.dispose();
  }
}
