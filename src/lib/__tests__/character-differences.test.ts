import { describe, expect, it } from "vitest";
import { GAME_CONSTANTS, getConfidenceCap } from "@/lib/constants";
import { starterCharacters } from "@/lib/starter-characters";

describe("character differences", () => {
  it("are described only for characters the rules treat differently", () => {
    for (const character of starterCharacters) {
      const isDifferent = getConfidenceCap(character.slug) !== GAME_CONSTANTS.CONFIDENCE_CAP;
      expect(Boolean(character.difference), character.name).toBe(isDifferent);
    }
  });

  it("states both Confidence caps and the cost of the higher one", () => {
    const unit = starterCharacters.find((c) => c.slug === GAME_CONSTANTS.CONFIDENCE_BOOSTED_SLUG);
    expect(unit?.difference?.detail).toContain(
      `${GAME_CONSTANTS.CONFIDENCE_CAP_BOOSTED} instead of ${GAME_CONSTANTS.CONFIDENCE_CAP}`
    );
    expect(GAME_CONSTANTS.CONFIDENCE_CAP / GAME_CONSTANTS.CONFIDENCE_CAP_BOOSTED).toBe(0.5);
    expect(unit?.difference?.detail).toContain("half the bonus");
  });
});
