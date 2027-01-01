import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config.js";

const SRC = join(process.cwd(), "src");

/** Old patch notes stay as written, and the closing notice names both places. */
const ALLOWED = new Set(["app/updates/page.tsx"]);

function sourceFiles(): string[] {
  return readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(ts|tsx|css)$/.test(file) && !file.endsWith(".test.ts"))
    .map((file) => relative(SRC, join(SRC, file)).split(sep).join("/"));
}

describe("the casino and Underbelly are gone", () => {
  it("sends every old page URL to the station", async () => {
    const redirects = await nextConfig.redirects?.();

    expect(redirects).toEqual([
      { source: "/primaris/casino/:path*", destination: "/station", permanent: false },
      { source: "/station/underbelly", destination: "/station", permanent: false },
    ]);
  });

  it("leaves no page or API route behind", () => {
    for (const dir of ["app/primaris/casino", "app/station/underbelly", "app/api/game/casino", "app/api/game/underbelly"]) {
      expect(existsSync(join(SRC, dir)), dir).toBe(false);
    }
  });

  it("is not mentioned or linked anywhere else in the game", () => {
    const mentions = sourceFiles().filter(
      (file) => !ALLOWED.has(file) && /casino|underbelly|gambl|contraband/i.test(readFileSync(join(SRC, file), "utf8"))
    );

    expect(mentions).toEqual([]);
  });
});
