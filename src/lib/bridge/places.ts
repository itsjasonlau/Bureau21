import { NAV_LABELS, type BureauNavLink } from "@/lib/navigation";

export interface PlaceGroup {
  name: string;
  places: readonly BureauNavLink[];
}

/** Every place in the game, grouped by what a pilot goes there for. */
export const PLACE_GROUPS: readonly PlaceGroup[] = [
  {
    name: "Pilot",
    places: [
      { href: "/house", label: "House" },
      { href: "/gym", label: "Gym" },
      { href: "/inventory", label: NAV_LABELS.gear },
      { href: "/heroes", label: NAV_LABELS.heroes },
      { href: "/station/armory", label: "Armory" },
      { href: "/station/academy", label: "The Academy" },
      { href: "/primaris/university", label: "University" },
      { href: "/primaris/training-grounds", label: "Training Grounds" },
      { href: "/primaris/tattoo-parlor", label: "Tattoo Parlor" },
      { href: "/account", label: "My Account" },
      { href: "/settings", label: "Settings" },
      { href: "/updates", label: "Updates" },
    ],
  },
  {
    name: "Industry",
    places: [
      { href: "/primaris/mining-rig", label: "Mining Rig" },
      { href: "/bank", label: "Bank" },
      { href: "/garden", label: NAV_LABELS.garden },
      { href: "/station/hydroponics", label: "Hydroponics Bay" },
      { href: "/primaris/refinery", label: "Refinery" },
      { href: "/primaris/salvage-yard", label: "Salvage Yard" },
      { href: "/primaris/outpost", label: "Outpost" },
      { href: "/station/docking-bay", label: "Docking Bay" },
      { href: "/station/fabrication", label: "Fabrication" },
      { href: "/station/bazaar", label: "Bazaar" },
      { href: "/primaris/pawn-shop", label: "Pawn Shop" },
      { href: "/primaris/exploration-bay", label: "Exploration Bay" },
      { href: "/primaris/smugglers-den", label: "Smuggler's Den" },
      { href: "/primaris/fishing-hut", label: "Fishing Hut" },
    ],
  },
  {
    name: "Shipyard",
    places: [
      { href: "/station/shipyard", label: NAV_LABELS.shipyard },
      { href: "/station/shipyard#smelter", label: "Smelter" },
      { href: "/station/shipyard#order", label: "Order ships" },
      { href: "/station/shipyard#queue", label: "Build queue" },
      { href: "/station/shipyard#dock", label: "Dock" },
    ],
  },
  {
    name: "War",
    places: [
      { href: "/war", label: NAV_LABELS.war },
      { href: "/war/standings", label: "Season standings" },
      { href: "/battle", label: "Battle" },
      { href: "/battle/simulator", label: "Simulator" },
      { href: "/battle/scanner", label: "Scanner" },
      { href: "/battle/watchlist", label: "Watchlist" },
      { href: "/battle/settings", label: "Battle Settings" },
      { href: "/station/outer-ring", label: "Outer Ring" },
      { href: "/primaris/fight-pit", label: "Fight Pit" },
      { href: "/primaris/info-broker", label: "Info Broker" },
    ],
  },
  {
    name: "Syndicate",
    places: [
      { href: "/station/syndicate-row", label: "Syndicate Row" },
      { href: "/chat", label: NAV_LABELS.chat },
      { href: "/boards", label: "Boards" },
      { href: "/quickposts", label: "QuickPosts" },
      { href: "/primaris/lounge", label: "Lounge" },
    ],
  },
];

/** The two hub pages that list whole districts. */
export const HUB_PLACES: readonly BureauNavLink[] = [
  { href: "/station", label: "Station" },
  { href: "/primaris", label: "Primaris" },
];
