import { describe, expect, it } from "vitest";
import { itemBonusText, itemEffectInWords, itemEffectText } from "@/lib/item-bonus";

describe("itemBonusText", () => {
  it("says what every kind of gear does", () => {
    expect(itemBonusText("credits", 15)).toBe("+15% credits from station actions");
    expect(itemBonusText("fuel", 20)).toBe("20% chance to save 1 fuel");
    expect(itemBonusText("atk", 6)).toBe("+6 ATK");
    expect(itemBonusText("def", 4)).toBe("+4 DEF");
    expect(itemBonusText("access", 0)).toBe("Opens restricted places");
  });
});

describe("itemEffectText", () => {
  it("says what a special card really does, not its empty bonus", () => {
    expect(itemEffectText({ name: "Centurion Venture Card", bonusType: "credits", bonusAmt: 0 })).toBe("Lets you invest at the Bank");
  });

  it("uses the bonus for everything else", () => {
    expect(itemEffectText({ name: "Pulse Repeater Mk I", bonusType: "credits", bonusAmt: 15 })).toBe("+15% credits from station actions");
  });
});

describe("itemEffectInWords", () => {
  it("spells out attack and defence and leaves the rest alone", () => {
    expect(itemEffectInWords({ name: "Tac-Ops Rifle", bonusType: "atk", bonusAmt: 55 })).toBe("+55 attack");
    expect(itemEffectInWords({ name: "Warden's Resolve", bonusType: "def", bonusAmt: 670 })).toBe("+670 defence");
    expect(itemEffectInWords({ name: "Centurion Venture Card", bonusType: "credits", bonusAmt: 0 })).toBe("Lets you invest at the Bank");
  });
});
