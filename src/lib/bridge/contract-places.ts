import {
  EXPLORATION_BALANCE,
  FIGHT_PIT_BALANCE,
  FISHING_BALANCE,
  GYM_TRAINING,
  MINING_BALANCE,
  PATROL_HULL_BALANCE,
  SMUGGLER_BALANCE,
} from "@/lib/balance";
import type { Means } from "@/lib/bridge/pilot-facts";
import { fuelNeeded, type ConsoleAction } from "@/lib/console-actions";
import { STUDY_COST } from "@/lib/courses";

export interface ContractPlace {
  href: string;
  label: string;
  /** What a pilot must have for one go, as the server checks it. */
  needs: (level: number) => Partial<Means>;
  /** False when working it takes more than the pilot's own means, so it is never the headline advice. */
  canSuggest?: boolean;
}

const onConsole = (action: ConsoleAction, more: Partial<Means> = {}): ContractPlace => ({
  href: "#console",
  label: "Pilot Console",
  needs: () => ({ fuel: fuelNeeded(action), ...more }),
});

/** The salvage route keeps its own price. */
const SALVAGE = { credits: 200, motivation: 10 };
const CHEAPEST_TRAINING = Math.min(...Object.values(GYM_TRAINING).map((training) => training.cost));

/** Where each daily contract is worked, by contract key. */
export const CONTRACT_PLACES: Readonly<Record<string, ContractPlace>> = {
  scan: onConsole("scan"),
  patrol: onConsole("patrol", { hull: PATROL_HULL_BALANCE.MIN_HULL }),
  jump: onConsole("jump"),
  belt: onConsole("mine"),
  dig: { href: "/primaris/mining-rig", label: "Mining Rig", needs: () => ({ motivation: MINING_BALANCE.MOTIVATION_COST }) },
  fish: { href: "/primaris/fishing-hut", label: "Fishing Hut", needs: () => ({ motivation: FISHING_BALANCE.MOTIVATION_COST }) },
  smuggle: { href: "/primaris/smugglers-den", label: "Smuggler's Den", needs: () => ({ motivation: SMUGGLER_BALANCE.MOTIVATION_COST }) },
  explore: {
    href: "/primaris/exploration-bay",
    label: "Exploration Bay",
    needs: () => ({ motivation: EXPLORATION_BALANCE.MOTIVATION_COST, fuel: EXPLORATION_BALANCE.FUEL_COST }),
  },
  salvage: { href: "/primaris/salvage-yard", label: "Salvage Yard", needs: () => SALVAGE },
  pit: {
    href: "/primaris/fight-pit",
    label: "Fight Pit",
    needs: (level) => ({
      motivation: FIGHT_PIT_BALANCE.MOTIVATION_COST,
      lifeForce: FIGHT_PIT_BALANCE.MIN_LIFE_FORCE,
      credits: FIGHT_PIT_BALANCE.ENTRY_FEE_BASE + FIGHT_PIT_BALANCE.ENTRY_FEE_PER_LEVEL * level,
    }),
  },
  study: { href: "/primaris/university", label: "University", needs: () => ({ motivation: STUDY_COST }) },
  refine: { href: "/primaris/refinery", label: "Refinery", needs: () => ({ ore: 1 }) },
  gym: { href: "/gym", label: "Gym", needs: () => ({ gymEnergy: CHEAPEST_TRAINING }) },
  pvp: { href: "/battle", label: "Battle Arena", needs: () => ({}), canSuggest: false },
};
