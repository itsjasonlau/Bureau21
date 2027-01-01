/**
 * Which purchases change anything in the engine today. Random events are
 * switched off and the auto-sell and automation effects are never read, so the
 * garden does not offer those for sale. `__tests__/garden.test.ts` checks this
 * list against the engine.
 */
import type { StaffRole } from "@/lib/hydroponics/config";

export const RESTING_EQUIPMENT: ReadonlySet<string> = new Set(["cameras", "automation"]);
export const RESTING_RESEARCH: ReadonlySet<string> = new Set(["sec1", "sec2", "sec3", "log3"]);
export const RESTING_ROLES: ReadonlySet<StaffRole> = new Set<StaffRole>(["harvester", "security"]);

export const RESTING_NOTE = "Has no effect in the garden right now, so it is not for sale here.";

export const EQUIPMENT_TEXT: Readonly<Record<string, { name: string; gain: string }>> = {
  irrigation: { name: "Sprinklers", gain: "5% less growing time per level" },
  grow_lights: { name: "Grow lamps", gain: "Better odds of high quality, for every bed in this dome" },
  soil: { name: "Rich soil", gain: "8% bigger harvests per level, for every bed in this dome" },
  cameras: { name: "Cameras", gain: RESTING_NOTE },
  automation: { name: "Automation rig", gain: RESTING_NOTE },
};

export const ROLE_TEXT: Readonly<Record<StaffRole, { name: string; job: string }>> = {
  gardener: { name: "Planter", job: "Replants the same crop, seeds included, while you are away." },
  botanist: { name: "Botanist", job: "Raises the odds of high quality in its dome, 2% per skill level." },
  harvester: { name: "Picker", job: "The station already picks ripe plants while you are away, so this robot has nothing extra to do." },
  security: { name: "Guard", job: "Nothing attacks the garden, so this robot has nothing to do." },
};
