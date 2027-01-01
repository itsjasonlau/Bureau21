/**
 * The field journal. Every entry pairs one true fact about plants on Earth with
 * what the same idea does in this garden. Sources: docs/garden-science.md.
 * An entry opens from the save itself, so nothing new has to be stored.
 */
import { PROPERTIES, TECH_TREE } from "@/lib/hydroponics/config";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";

export interface JournalEntry {
  id: string;
  title: string;
  /** True on Earth. */
  fact: string;
  /** What the engine really does. */
  garden: string;
  /** Shown while the page is still blank. */
  hint: string;
  source: { name: string; url: string };
  isFound: (state: HydroponicsGameState) => boolean;
}

const hasPlanted = (s: HydroponicsGameState) =>
  s.totalHarvests > 0 || s.properties.some((p) => p.plots.some((q) => q.cropId !== null));
const hasGrown = (s: HydroponicsGameState, cropId: string) => (s.totalCropsGrown[cropId] ?? 0) > 0;
const hasEquipment = (s: HydroponicsGameState, id: string) => s.properties.some((p) => (p.equipment[id] ?? 0) > 0);
const owns = (s: HydroponicsGameState, id: string) => s.properties.some((p) => p.id === id);
const hasOpenBed = (s: HydroponicsGameState) => s.properties.some((p) => p.plots.some((q) => q.plotType === "outdoor"));

/** Each harvest pays 1 research point and better ones pay more, so any surplus means one came out Premium or better. */
function hasPickedPremium(s: HydroponicsGameState): boolean {
  const spent = TECH_TREE.filter((t) => s.techUnlocked.includes(t.id)).reduce((sum, t) => sum + t.rpCost, 0);
  return spent + s.researchPoints > s.totalHarvests;
}

export const JOURNAL: readonly JournalEntry[] = [
  {
    id: "thirsty-seeds", title: "A seed wakes up by drinking",
    fact: "A dry seed swells as it soaks up water, until its coat splits and the first root pushes out. Most seeds fail if they are drowned, because they need oxygen too.",
    garden: "Every bed here starts the same way: seed in, water on, sprout up.",
    hint: "Plant your first seed.",
    source: { name: "University of Minnesota", url: "https://open.lib.umn.edu/horticulture/chapter/9-2-seed-physiology/" },
    isFound: hasPlanted,
  },
  {
    id: "roots-breathe", title: "Roots need air",
    fact: "On the International Space Station, lettuce grows in small pillows of clay. They keep water and air balanced around the roots, because floating water can drown them.",
    garden: "Lamp beds are sheltered like that. Plants in them finish 15% sooner.",
    hint: "Pick your first harvest.",
    source: { name: "NASA", url: "https://www.nasa.gov/content/growing-plants-in-space" },
    isFound: (s) => s.totalHarvests > 0,
  },
  {
    id: "someone-visits", title: "Somebody has to visit the flowers",
    fact: "Three out of four crops that give us fruit or seeds depend at least partly on animals such as bees to carry pollen.",
    garden: "Sunlit beds are open to the glow moths. They take 20% longer and give 25% more.",
    hint: "Open a dome with sunlit beds.",
    source: { name: "FAO, United Nations", url: "https://www.fao.org/pollination/about/en/" },
    isFound: hasOpenBed,
  },
  {
    id: "night-clock", title: "Plants measure the night",
    fact: "Chrysanthemums only set flower buds when nights are long. What they count is unbroken darkness, not daylight.",
    garden: "Sunlit beds follow the seasons. Seeds sown in summer finish soonest and give the most. Winter is slowest.",
    hint: "Grow the garden to three domes.",
    source: { name: "Oregon State University", url: "https://extension.oregonstate.edu/news/what-are-short-day-long-day-plants" },
    isFound: (s) => owns(s, "p3"),
  },
  {
    id: "water-climbs", title: "Water climbs up and floats away",
    fact: "Roots pull water in, it travels up the stem, and it leaves as vapour through tiny holes in the leaves called stomata.",
    garden: "Each sprinkler level cuts growing time by 5% in its dome.",
    hint: "Fit sprinklers in any dome.",
    source: { name: "NOAA", url: "https://www.noaa.gov/education/resource-collections/freshwater/water-cycle" },
    isFound: (s) => hasEquipment(s, "irrigation"),
  },
  {
    id: "pink-light", title: "Why space gardens glow pink",
    fact: "Leaves bounce back green light and soak up more red and blue. NASA tunes its plant lamps to red and blue, so the chamber glows pink.",
    garden: "In lamp beds, each grow lamp level improves the odds of a high quality harvest.",
    hint: "Fit grow lamps in any dome.",
    source: { name: "NASA", url: "https://www.nasa.gov/content/growing-plants-in-space" },
    isFound: (s) => hasEquipment(s, "grow_lights"),
  },
  {
    id: "green-nitrogen", title: "The green comes from the soil",
    fact: "Nitrogen is part of chlorophyll, the green stuff that catches light. Dark green leaves are a sign that a plant is getting enough.",
    garden: "Each level of rich soil makes harvests 8% bigger.",
    hint: "Enrich the soil in any dome.",
    source: { name: "University of Georgia", url: "https://site.extension.uga.edu/tattnall/?p=456" },
    isFound: (s) => hasEquipment(s, "soil"),
  },
  {
    id: "corn-was-grass", title: "Corn used to be a wild grass",
    fact: "About 9,000 years ago, farmers in Mexico began collecting seeds from a grass called teosinte. Keeping the best seeds, year after year, turned it into corn.",
    garden: "You just picked something better than Standard. That is the kind of plant a breeder would keep.",
    hint: "Pick a Premium harvest or better.",
    source: { name: "eLife", url: "https://elifesciences.org/articles/05861" },
    isFound: hasPickedPremium,
  },
  {
    id: "one-cabbage", title: "Six vegetables, one species",
    fact: "Broccoli, cauliflower, kale, cabbage, Brussels sprouts and kohlrabi are all the same species. People chose different parts to make bigger.",
    garden: "Genetics research shifts your odds from Rough towards the better grades.",
    hint: "Research Better Quality I.",
    source: { name: "Mabry and others, 2021", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8476135/" },
    isFound: (s) => s.techUnlocked.includes("gen1"),
  },
  {
    id: "mixed-parents", title: "Mixed parents, bigger plants",
    fact: "Cross two different lines of corn and the young plants often grow larger and stronger than either parent. Darwin noticed it in his own corn.",
    garden: "Hybrid Seeds adds 2 to the base harvest of every crop.",
    hint: "Research Hybrid Seeds.",
    source: { name: "eLife", url: "https://elifesciences.org/articles/05861" },
    isFound: (s) => s.techUnlocked.includes("gen4"),
  },
  {
    id: "living-springs", title: "A vine can make a spring",
    fact: "A cucumber tendril coils because a ribbon of special cells inside it shrinks more on one side. Pull on the coil and it winds tighter instead of undoing.",
    garden: "Your Coilvine grows the same shape, wound around its own stem.",
    hint: "Pick a Coilvine.",
    source: { name: "Harvey Mudd College", url: "https://hmc.edu/physics/?p=4790" },
    isFound: (s) => hasGrown(s, "coca"),
  },
  {
    id: "golden-angle", title: "The angle most plants agree on",
    fact: "Look down on a growing tip. In most plants each new leaf starts about 137.5 degrees round from the last one. Why plants settled on that angle is still argued about.",
    garden: "Look down on an Emberbloom. Its petals are set at that angle.",
    hint: "Pick an Emberbloom.",
    source: { name: "Scientific Reports", url: "https://www.nature.com/articles/srep15358" },
    isFound: (s) => hasGrown(s, "poppy"),
  },
];

export function foundEntries(state: HydroponicsGameState): JournalEntry[] {
  return JOURNAL.filter((e) => e.isFound(state));
}

/** Entries that open between two moments of the same save. */
export function newlyFound(before: HydroponicsGameState, after: HydroponicsGameState): JournalEntry[] {
  return JOURNAL.filter((e) => !e.isFound(before) && e.isFound(after));
}

export function ownedTierCount(state: HydroponicsGameState): string {
  return `${state.properties.length} of ${PROPERTIES.length}`;
}
