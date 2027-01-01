import { describe, expect, it } from "vitest";
import { itemBonusText } from "@/lib/item-bonus";

describe("itemBonusText", () => {
  it("says what every kind of gear does", () => {
    expect(itemBonusText("credits", 15)).toBe("+15% credits from station actions");
    expect(itemBonusText("fuel", 20)).toBe("20% chance to save 1 fuel");
    expect(itemBonusText("atk", 6)).toBe("+6 ATK");
    expect(itemBonusText("def", 4)).toBe("+4 DEF");
    expect(itemBonusText("access", 0)).toBe("Opens restricted places");
  });
});
