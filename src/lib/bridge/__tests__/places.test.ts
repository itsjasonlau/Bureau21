import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONTRACT_PLACES } from "@/lib/bridge/contract-places";
import { HUB_PLACES, PLACE_GROUPS } from "@/lib/bridge/places";
import { DAILY_CONTRACT_POOL } from "@/lib/daily-contracts";
import { sideRailLinks, topNavLinks } from "@/lib/navigation";

const APP = join(process.cwd(), "src/app");
/** Opened from inside the University, never on its own. */
const INNER_PAGES = ["/primaris/university/study-hall"];

const places = [...PLACE_GROUPS.flatMap((group) => group.places), ...HUB_PLACES];
const hrefs = new Set(places.map((place) => place.href));

function pagesUnder(route: string): string[] {
  const folder = join(APP, route);
  const inner = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("["))
    .flatMap((entry) => pagesUnder(`${route}/${entry.name}`));
  return existsSync(join(folder, "page.tsx")) ? [route, ...inner] : inner;
}

describe("places on the Bridge", () => {
  it("keeps every destination the navigation has", () => {
    const missing = [...sideRailLinks, ...topNavLinks].filter((link) => link.href !== "/lobby" && !hrefs.has(link.href));
    expect(missing).toEqual([]);
  });

  it("reaches every station, Primaris and battle page", () => {
    const pages = ["/station", "/primaris", "/battle", "/war"].flatMap(pagesUnder);
    expect(pages.filter((page) => !hrefs.has(page) && !INNER_PAGES.includes(page))).toEqual([]);
  });

  it("lists each place once and only links to pages that exist", () => {
    expect(hrefs.size).toBe(places.length);
    const broken = places.filter((place) => !existsSync(join(APP, place.href.split("#")[0], "page.tsx")));
    expect(broken).toEqual([]);
  });

  it("uses the same names as the rest of the game", () => {
    const names = new Map([...sideRailLinks, ...topNavLinks].map((link) => [link.href, link.label]));
    const renamed = places.filter((place) => names.has(place.href) && names.get(place.href) !== place.label);
    expect(renamed).toEqual([]);
  });

  it("knows where every daily contract is worked", () => {
    expect(DAILY_CONTRACT_POOL.map((contract) => contract.key).filter((key) => !CONTRACT_PLACES[key])).toEqual([]);
  });
});
