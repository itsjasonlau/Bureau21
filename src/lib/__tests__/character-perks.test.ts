import { describe, expect, it } from "vitest";
import { GAME_CONSTANTS, getConfidenceCap } from "@/lib/constants";
import { starterCharacters } from "@/lib/starter-characters";

describe("character perks", () => {
  it("only advertises a perk on characters the rules treat differently", () => {
    for (const character of starterCharacters) {
      const hasRealPerk = getConfidenceCap(character.slug) !== GAME_CONSTANTS.CONFIDENCE_CAP;
      expect(Boolean(character.perk), character.name).toBe(hasRealPerk);
    }
  });

  it("states the real confidence caps", () => {
    const perk = starterCharacters.find((c) => c.slug === GAME_CONSTANTS.CONFIDENCE_BOOSTED_SLUG)?.perk;
    expect(perk?.value).toBe(`${GAME_CONSTANTS.CONFIDENCE_CAP_BOOSTED} max`);
    expect(perk?.description).toContain(`instead of ${GAME_CONSTANTS.CONFIDENCE_CAP}`);
  });
});
