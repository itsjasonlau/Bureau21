import { describe, expect, it } from "vitest";
import { itemTierLabel } from "@/lib/item-labels";

describe("itemTierLabel", () => {
  it("names vendor gear by its clearance, not by field gadget rarity", () => {
    expect(itemTierLabel({ name: "Tac-Ops Rifle", type: "weapon", tier: 3 })).toBe("Blue clearance");
    expect(itemTierLabel({ name: "Trainee Vest", type: "armor", tier: 1 })).toBe("Gray clearance");
  });

  it("keeps rarity names for field gadgets and special items", () => {
    expect(itemTierLabel({ name: "Void Aegis Mk III", type: "shield", tier: 3 })).toBe("Legendary");
    expect(itemTierLabel({ name: "God Card", type: "special", tier: 5 })).toBe("Mythic");
  });

  it("falls back to the tier number", () => {
    expect(itemTierLabel({ name: "Old thing", type: "weapon", tier: 9 })).toBe("Tier 9");
  });
});
