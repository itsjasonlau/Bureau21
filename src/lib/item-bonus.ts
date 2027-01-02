/** What an equipped station item does, in words. Mirrors applyEquipmentBonuses. */
export function itemBonusText(bonusType: string, bonusAmt: number): string {
  switch (bonusType) {
    case "credits": return `+${bonusAmt}% credits from station actions`;
    case "xp": return `+${bonusAmt}% XP from station actions`;
    case "hull": return `Hull takes ${bonusAmt} less damage`;
    case "fuel": return `${bonusAmt}% chance to save 1 fuel`;
    case "access": return "Opens restricted places";
    case "atk": return `+${bonusAmt} attack`;
    case "def": return `+${bonusAmt} defence`;
    default: return `+${bonusAmt} ${bonusType.toUpperCase()}`;
  }
}

/** One-off cards and rings work by name. Their stored bonus is 0. */
const SPECIAL_EFFECTS: Readonly<Record<string, string>> = {
  "Centurion Venture Card": "Lets you invest at the Bank",
  "Nexus Limitless Yield": "No limit on one investment at the Bank",
  "God Card": "Wear any gear at any level",
  "Ring Of Power": "Wear any gear at any level",
};

/** What an item does, for a caption. */
export function itemEffectText({ name, bonusType, bonusAmt }: { name: string; bonusType: string; bonusAmt: number }): string {
  return SPECIAL_EFFECTS[name] ?? itemBonusText(bonusType, bonusAmt);
}
