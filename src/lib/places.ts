import type { Place } from "@/components/ui/place-list";
import { NAV_LABELS } from "@/lib/navigation";
import { formatUnlocksIn, getRouteLock } from "@/lib/station-locks";

export interface PlaceGroup { title: string; places: readonly Place[] }

const at = (name: string, href: string, does: string): Place => ({ name, href, does });

/** The Station, by what a player wants to do there. */
export const STATION_PLACES: readonly PlaceGroup[] = [
  {
    title: "Gear up",
    places: [
      at("Armory", "/station/armory", "Buy weapons and armor and try them on first"),
      at("Fabrication", "/station/fabrication", "Dig ore and make gear from it"),
      at("Bazaar", "/station/bazaar", "See the loot other pilots carry"),
    ],
  },
  {
    title: "Earn",
    places: [
      at("Docking Bay", "/station/docking-bay", "Take one contract an hour for credits and XP"),
      at("Hydroponics Bay", "/station/hydroponics", "Grow plants and sell the harvest"),
    ],
  },
  {
    title: "Fight",
    places: [
      at(NAV_LABELS.shipyard, "/station/shipyard", "Turn ore into alloy and build warships"),
      at("Outer Ring", "/station/outer-ring", "Fight three strong computer pilots, from level 15"),
      at("The Academy", "/station/academy", "Choose how you split attack and defence"),
    ],
  },
  {
    title: "Team up",
    places: [at("Syndicate Row", "/station/syndicate-row", "Start a syndicate or join one with its tag")],
  },
];

/** The city. */
export const PRIMARIS_PLACES: readonly PlaceGroup[] = [
  {
    title: "Earn",
    places: [
      at("Outpost", "/primaris/outpost", "Collect credits and XP once a day"),
      at("Mining Rig", "/primaris/mining-rig", "Dig up ore and get paid for it"),
      at("Fishing Hut", "/primaris/fishing-hut", "Cast a line and sell what you catch"),
      at("Exploration Bay", "/primaris/exploration-bay", "Fly out and see what you find"),
      at("Smuggler's Den", "/primaris/smugglers-den", "Pick a safe small delivery or a big risky one"),
    ],
  },
  {
    title: "Buy and sell",
    places: [
      at("Bank", "/bank", "Keep credits in the vault, borrow and invest"),
      at("Salvage Yard", "/primaris/salvage-yard", "Three items a day at fixed prices"),
      at("Pawn Shop", "/primaris/pawn-shop", "Sell gear you do not want"),
      at("Refinery", "/primaris/refinery", "Sell ore"),
    ],
  },
  {
    title: "Fight and learn",
    places: [
      at("Fight Pit", "/primaris/fight-pit", "Pay to fight a computer pilot near your level"),
      at("Training Grounds", "/primaris/training-grounds", "What each stat does and where to train it"),
      at("University", "/primaris/university", "Take courses that help you everywhere"),
      at("Info Broker", "/primaris/info-broker", "Buy the full stats of another pilot"),
    ],
  },
  {
    title: "Meet people",
    places: [
      at("Lounge", "/primaris/lounge", "See who was here lately"),
      at("QuickPosts", "/quickposts", "Send another pilot a short message"),
      at("Tattoo Parlor", "/primaris/tattoo-parlor", "Get a tattoo for your pilot"),
    ],
  },
];

/** Marks the places this account is still too new for. */
export function withLocks(groups: readonly PlaceGroup[], accountAgeDays: number): PlaceGroup[] {
  return groups.map((group) => ({
    ...group,
    places: group.places.map((place) => {
      const lock = getRouteLock(place.href, accountAgeDays);
      return lock.locked ? { ...place, closed: formatUnlocksIn(lock.daysRemaining).replace("Unlocks", "Opens") } : place;
    }),
  }));
}
