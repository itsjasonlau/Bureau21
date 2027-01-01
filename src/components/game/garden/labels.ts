/** Keeps HTML labels over things in the 3D garden. Runs every drawn frame, so it only touches transforms. */
import type { GardenWorld } from "./world/world";

const LABEL_FAR = 62;
const TOOLS_FAR = 42;
const EDGE = 0.02;

export type LabelNodes = Map<string, HTMLElement>;

function put(node: HTMLElement, x: number, y: number, isShown: boolean): void {
  const shown = isShown && x > EDGE && x < 1 - EDGE && y > 0.07 && y < 0.97;
  node.style.visibility = shown ? "visible" : "hidden";
  if (shown) node.style.transform = `translate(-50%, -100%) translate(${(x * 100).toFixed(2)}cqw, ${(y * 100).toFixed(2)}cqh)`;
}

/** Keys: a landmark as `id:dome`, `next`, `yard` and `bed`, whose target is in `data-plot`. */
export function placeLabels(world: GardenWorld, nodes: LabelNodes): void {
  const far = world.rig.distance / Math.max(1, 1.9 - world.rig.camera.aspect);
  for (const mark of world.landmarks) {
    const node = nodes.get(`${mark.id}:${mark.propertyId}`);
    if (!node) continue;
    const at = world.project(mark, mark.height + 0.35);
    put(node, at.x, at.y, far < (mark.id === "tools" ? TOOLS_FAR : LABEL_FAR));
  }
  const next = nodes.get("next");
  const dome = world.shownDomes().find((d) => world.isForSale(d.propertyId));
  if (next && dome) {
    const at = world.project(dome, 6.4);
    put(next, at.x, Math.max(at.y, 0.15), at.inFront && at.y > -0.05);
  }
  const yard = nodes.get("yard");
  if (yard) {
    const at = world.outside.screenSpot();
    const under = world.rig.groundAt(at.x * 2 - 1, 1 - at.y * 2);
    const isHidden = under && world.shownDomes().some((d) => Math.hypot(d.x - under.x, d.z - under.z) < d.radius + 1);
    put(yard, at.x, at.y + 0.13, !isHidden);
  }
  const bubble = nodes.get("bed");
  const bed = world.beds.visuals.get(bubble?.dataset.plot ?? "");
  if (bubble && bed) {
    const at = world.project(bed, 2.1);
    put(bubble, at.x, at.y, true);
  }
}
