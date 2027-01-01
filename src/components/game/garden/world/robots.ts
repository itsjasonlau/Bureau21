/** Hired staff: round hovering helpers that drift from bed to bed in the dome they look after. */
import * as THREE from "three";
import type { StaffMember } from "@/lib/hydroponics/types";
import { domeFor, type Point } from "@/lib/garden/layout";
import { ball, box, cylinder, finish, merge, pose, rng, send } from "./geo";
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

/** More than the 30 robots a player can hire. */
const MAX_HELPERS = 40;

interface Helper { body: THREE.Object3D; role: StaffMember["role"]; home: string; at: THREE.Vector2; to: Point; wait: number; random: () => number; phase: number }

export class Robots {
  readonly group = new THREE.Group();
  private readonly helpers = new Map<string, Helper>();
  private readonly batches = new Map<string, THREE.InstancedMesh>();
  private readonly material = createMaterial();

  /** Unassigned helpers wait on the charging pads at `dock`. */
  sync(staff: readonly StaffMember[], dock: Point): void {
    const ids = new Set(staff.map((s) => s.id));
    for (const [id, h] of this.helpers) {
      if (!ids.has(id)) this.helpers.delete(id);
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
      const start = home === "dock" ? slot : domeFor(home).beds[i % domeFor(home).beds.length];
      this.helpers.set(s.id, { body: new THREE.Object3D(), role: s.role, home, at: new THREE.Vector2(start.x, start.z), to: start, wait: i * 0.7, random: rng(i * 31 + 7), phase: i * 1.9 });
    });
    this.place(0);
  }

  private batch(role: StaffMember["role"]): THREE.InstancedMesh {
    const ready = this.batches.get(role);
    if (ready) return ready;
    const made = new THREE.InstancedMesh(helper(role), this.material, MAX_HELPERS);
    made.count = 0;
    made.frustumCulled = false;
    this.batches.set(role, made);
    this.group.add(made);
    return made;
  }

  private place(time: number): void {
    this.batches.forEach((b) => { b.count = 0; });
    for (const h of this.helpers.values()) {
      const batch = this.batch(h.role);
      if (batch.count >= MAX_HELPERS) continue;
      const isParked = h.home === "dock" && Math.hypot(h.to.x - h.at.x, h.to.z - h.at.y) < 0.1;
      h.body.position.set(h.at.x, (isParked ? 0.95 : HOVER) + Math.sin(time * 2 + h.phase) * 0.09, h.at.y);
      h.body.updateMatrix();
      batch.setMatrixAt(batch.count++, h.body.matrix);
    }
    this.batches.forEach((b) => { b.visible = b.count > 0; if (b.visible) send(b.instanceMatrix, b.count); });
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
        h.body.rotation.y += Math.atan2(Math.sin(facing - h.body.rotation.y), Math.cos(facing - h.body.rotation.y)) * Math.min(1, dt * 5);
      } else if (h.home !== "dock") {
        h.wait -= dt;
        if (h.wait <= 0) {
          const { beds } = domeFor(h.home);
          const bed = beds[Math.floor(h.random() * beds.length)];
          h.to = { x: bed.x + (h.random() - 0.5) * 1.2, z: bed.z + 1.35 };
          h.wait = 2 + h.random() * 3.5;
        }
      }
    }
    this.place(time);
  }

  dispose(): void {
    this.batches.forEach((b) => { b.geometry.dispose(); b.dispose(); });
    this.material.dispose();
  }
}
