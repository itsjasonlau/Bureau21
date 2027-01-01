/** What an equipped station item does, in words. Mirrors applyEquipmentBonuses. */
export function itemBonusText(bonusType: string, bonusAmt: number): string {
  switch (bonusType) {
    case "credits": return `+${bonusAmt}% credits from station actions`;
    case "xp": return `+${bonusAmt}% XP from station actions`;
    case "hull": return `Hull takes ${bonusAmt} less damage`;
    case "fuel": return `${bonusAmt}% chance to save 1 fuel`;
    case "access": return "Opens restricted places";
    default: return `+${bonusAmt} ${bonusType.toUpperCase()}`;
  }
}
