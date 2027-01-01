import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { getStarterCharacter, pilotFigureSrc, pilotPortraitSrc, starterCharacters } from "@/lib/starter-characters";

const sizeOf = async (src: string) => {
  const { width, height, hasAlpha } = await sharp(path.join(process.cwd(), "public", src)).metadata();
  return { width, height, hasAlpha };
};

describe("pilot pictures", () => {
  it("exist for every pilot at the sizes the pages reserve", async () => {
    for (const character of starterCharacters) {
      expect(await sizeOf(pilotPortraitSrc(character)), character.slug).toEqual({ width: 512, height: 512, hasAlpha: true });
      expect(await sizeOf(pilotFigureSrc(character)), character.slug).toEqual({ width: 800, height: 1200, hasAlpha: true });
    }
  });

  it("are described differently for each pilot", () => {
    expect(new Set(starterCharacters.map((character) => character.look)).size).toBe(starterCharacters.length);
  });
});

describe("getStarterCharacter", () => {
  it("falls back to the first pilot for a missing or unknown slug", () => {
    for (const slug of [undefined, null, "", "not-a-slug"]) {
      expect(getStarterCharacter(slug)).toBe(starterCharacters[0]);
    }
  });

  it("still understands the old slugs", () => {
    expect(getStarterCharacter("glacier-wisp").slug).toBe("base-white");
  });
});
