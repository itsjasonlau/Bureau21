/** What each purchase does, in plain words. Things that do nothing are listed in `hydroponics/not-for-sale.ts`. */
import type { StaffRole } from "@/lib/hydroponics/config";

export const RESTING_NOTE = "Has no effect in the garden right now, so it is not for sale here.";

export const EQUIPMENT_TEXT: Readonly<Record<string, { name: string; gain: string }>> = {
  irrigation: { name: "Sprinklers", gain: "5% less growing time per level" },
  grow_lights: { name: "Grow lamps", gain: "Better odds of high quality, for every bed in this dome" },
  soil: { name: "Rich soil", gain: "8% bigger harvests per level, for every bed in this dome" },
  cameras: { name: "Cameras", gain: RESTING_NOTE },
  automation: { name: "Automation rig", gain: RESTING_NOTE },
};

export const ROLE_TEXT: Readonly<Record<StaffRole, { name: string; job: string }>> = {
  gardener: { name: "Planter", job: "Picks each ripe bed in its dome once while you are away and plants the same crop again, seeds included." },
  botanist: { name: "Botanist", job: "Raises the odds of high quality in its dome, 2% per skill level." },
  harvester: { name: "Picker", job: "Picks ripe plants in its dome while you are away and carries them to the store. Without it they wait for you, and never spoil." },
  security: { name: "Guard", job: "Nothing attacks the garden, so this robot has nothing to do. It is still paid, and you can let it go." },
};
