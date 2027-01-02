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
    title: "Warships",
    places: [
      at(NAV_LABELS.shipyard, "/station/shipyard", "Turn ore into alloy and build warships"),
      at(NAV_LABELS.war, "/war", "Raid pirates and take land with your ships"),
    ],
  },
  {
    title: "Fight and learn",
    places: [
      at("Outer Ring", "/station/outer-ring", "Fight three strong computer pilots, from level 15"),
      at("The Academy", "/station/academy", "Choose how you split attack and defence"),
    ],
  },
  {
    title: "Meet people",
    places: [
      at("Syndicate Row", "/station/syndicate-row", "Start a syndicate or join one with its tag"),
      at(NAV_LABELS.chat, "/chat", "Talk with every pilot on the station"),
    ],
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

const BATTLE_PLACES: PlaceGroup = {
  title: "More ways to fight",
  places: [
    at("Battle", "/battle", "Fight other players"),
    at("Simulator", "/battle/simulator", "Practise against a hologram. You cannot get hurt"),
    at("Fight Pit", "/primaris/fight-pit", "Pay to fight a computer pilot near your level"),
    at("Scanner", "/battle/scanner", "Look for players by level and more"),
    at("Watchlist", "/battle/watchlist", "Keep a list of pilots you want to fight again"),
    at("Combat settings", "/battle/settings", "Choose how you fight"),
  ],
};

const ACCOUNT_PLACES: PlaceGroup = {
  title: "Your account",
  places: [
    at("Account", "/account", "See your details and change your look"),
    at("House", "/house", "See your stats, gear and fights"),
    at("Settings", "/settings", "Change your name, colours and shortcuts"),
  ],
};

const NEWS_PLACES: PlaceGroup = {
  title: "News and help",
  places: [
    at("Updates", "/updates", "See what changed in the game"),
    at("Announcements", "/boards/announcements", "Read news about the game"),
    at("Game Help", "/boards/game-help", "Ask when you are stuck"),
    at("Bugs", "/boards/bugfix", "Tell us when something is broken"),
  ],
};

/** The group a page belongs to, without the page itself. Null when it stands alone. */
export function nearbyPlaces(href: string, accountAgeDays: number): PlaceGroup | null {
  const groups = [...STATION_PLACES, ...PRIMARIS_PLACES, BATTLE_PLACES, ACCOUNT_PLACES, NEWS_PLACES];
  const home = groups.find((group) => group.places.some((place) => href === place.href || href.startsWith(`${place.href}/`)));
  if (!home) return null;
  const places = home.places.filter((place) => place.href !== href);
  return places.length === 0 ? null : withLocks([{ ...home, places }], accountAgeDays)[0];
}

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
