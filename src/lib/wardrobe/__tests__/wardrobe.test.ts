import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { ARMOR, WEAPONS } from "@/lib/equipment-data";
import { ITEM_TEMPLATES, SPECIAL_ITEMS } from "@/lib/item-data";
import { ARMOR_LOOKS } from "../armor-looks";
import { BARE, lookOf, outfitOf, withItem, wornBy } from "../outfit";
import { itemColour, itemRank, pictureSlug, pictureSrc } from "../picture";
import { fightNumbers, isWearable, loadout, takeOff, tryOn, type GearItem } from "../try-on";
import { LOOT_WEAPON_LOOKS, WEAPON_LOOKS } from "../weapon-looks";

const PUBLIC = join(process.cwd(), "public");

const WEARABLE = [
  ...WEAPONS.map(({ name }) => ({ name, type: "weapon" })),
  ...ARMOR.map(({ name }) => ({ name, type: "armor" })),
  ...ITEM_TEMPLATES.map(({ name, type }) => ({ name, type })),
];

/** The names of the meshes and clips inside a .glb, read from its JSON part. */
function contentsOf(file: string): { nodes: string[]; clips: string[] } {
  const bytes = readFileSync(join(PUBLIC, file));
  const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8"));
  const names = (list: { name: string }[] = []) => list.map((entry) => entry.name);
  return { nodes: names(json.nodes), clips: names(json.animations) };
}

const gear = (id: string, type: string, name: string, equipped: boolean, bonusType = "def", bonusAmt = 10): GearItem =>
  ({ id, type, name, equipped, tier: 1, bonusType, bonusAmt });

describe("every item in the game", () => {
  it.each(WEARABLE)("$name shows on the pilot", (item) => {
    expect(lookOf(item)).not.toBeNull();
  });

  it.each([...WEARABLE, ...Object.values(SPECIAL_ITEMS)])("$name has a picture", ({ name }) => {
    expect(existsSync(join(PUBLIC, pictureSrc(name)))).toBe(true);
  });

  it("never shares a picture with another item", () => {
    const slugs = WEARABLE.map(({ name }) => pictureSlug(name));
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("the wardrobe model", () => {
  const { nodes, clips } = contentsOf("game/world/pilots/wardrobe.glb");

  it("holds every piece the looks ask for", () => {
    const pieces = new Set(WEARABLE.flatMap((item) => {
      const look = lookOf(item);
      return [look?.armor, look?.shield, look?.engine].flatMap((recipe) => recipe?.pieces ?? []);
    }));
    expect(Object.keys(ARMOR_LOOKS).length).toBe(ARMOR.length);
    expect([...pieces].filter((piece) => !nodes.some((n) => n.startsWith(`wear-${piece}_`)))).toEqual([]);
  });

  it("holds every weapon the looks ask for", () => {
    const models = new Set(Object.values({ ...WEAPON_LOOKS, ...LOOT_WEAPON_LOOKS }).map(({ model }) => model));
    expect([...models].filter((model) => !nodes.some((n) => n.startsWith(`arm-${model}_`)))).toEqual([]);
  });

  it("holds a pose for each way of carrying a weapon", () => {
    expect(clips).toEqual(expect.arrayContaining(["hold-low", "hold-staff", "hold-rest", "hold-port", "hold-fist", "admire"]));
  });
});

describe("outfitOf", () => {
  it("shows only what is equipped", () => {
    const outfit = outfitOf([gear("a", "armor", "Trainee Vest", true), gear("w", "weapon", "Standard Baton", false)]);
    expect(outfit.armor).toBe(ARMOR_LOOKS["Trainee Vest"]);
    expect(outfit.weapon).toBeNull();
  });

  it("lets the first equipped item of a type win, as in a fight", () => {
    const outfit = outfitOf([gear("a", "armor", "Trainee Vest", true), gear("b", "armor", "Riot Pads", true)]);
    expect(outfit.armor).toBe(ARMOR_LOOKS["Trainee Vest"]);
  });

  it("is unchanged by a card or an unknown name", () => {
    expect(withItem(BARE, { name: "God Card", type: "special" })).toBe(BARE);
    expect(withItem(BARE, { name: "No such thing", type: "armor" })).toBe(BARE);
  });
});

describe("wornBy", () => {
  it("gives away names and types of equipped gear and nothing else", () => {
    const items = [gear("secret-id", "armor", "Trainee Vest", true), gear("b", "weapon", "Standard Baton", false)];
    expect(wornBy(items)).toEqual([{ name: "Trainee Vest", type: "armor", equipped: true }]);
  });
});

describe("trying on", () => {
  const vest = gear("vest", "armor", "Trainee Vest", true, "def", 3);
  const coat = gear("coat", "armor", "The Founder's Coat", false, "def", 870);
  const baton = gear("baton", "weapon", "Standard Baton", true, "atk", 3);
  const base = { strength: 60, atkSplit: 50 };

  it("swaps the slot, keeps the other slots and leaves the real items alone", () => {
    const items = [vest, coat, baton];
    const tried = tryOn(items, coat);
    expect(loadout(tried)).toMatchObject({ armor: { id: "coat" }, weapon: { id: "baton" }, shield: null, engine: null });
    expect(tried).toHaveLength(3);
    expect(items).toEqual([vest, coat, baton]);
  });

  it("shows the change in strength", () => {
    const items = [vest, coat, baton];
    const now = fightNumbers(base, items);
    const next = fightNumbers(base, tryOn(items, coat));
    expect(next.def - now.def).toBe(867);
    expect(next.atk).toBe(now.atk);
  });

  it("takes one item off", () => {
    expect(loadout(takeOff([vest, baton], "vest"))).toMatchObject({ armor: null, weapon: { id: "baton" } });
  });

  it("knows that cards are carried, not worn", () => {
    expect(isWearable("engine")).toBe(true);
    expect(isWearable("special")).toBe(false);
  });
});

describe("item pictures", () => {
  it("names files safely", () => {
    expect(pictureSlug("The Founder's Coat")).toBe("the-founders-coat");
    expect(pictureSlug("../etc/passwd")).toBe("etc-passwd");
  });

  it("colours and ranks by clearance, then by rarity", () => {
    expect(itemRank("Trainee Vest", "armor", 1)).toBe("Gray clearance");
    expect(itemRank("Void Aegis Mk III", "shield", 3)).toBe("Legendary");
    expect(itemRank("God Card", "special", 5)).toBe("Exclusive");
    expect(itemColour("Nothing we know", "engine", 9)).toBe(itemColour("Ion Thruster Mk I", "engine", 1));
  });
});
