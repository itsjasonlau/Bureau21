import { describe, expect, test } from "vitest";
import { DEFAULT_FILTERS, hiddenFilterCount, parseSavedScan, scanBody, scanProblem, startingFilters } from "./filters";

describe("scanBody", () => {
  test("sends only the page and the order when nothing is switched on", () => {
    expect(scanBody(DEFAULT_FILTERS, 1)).toEqual({ page: 1, sortBy: "level" });
  });

  test("sends every filter that is on", () => {
    const filters = {
      ...DEFAULT_FILTERS,
      levelEnabled: true, levelMin: 5, levelMax: 20,
      minAgeDaysEnabled: true, minAgeDays: 7,
      gender: "female" as const,
      sameSector: true, onlineOnly: true, excludeWatchlist: true, excludeStaff: true, attackableOnly: true,
      syndicateFilter: "not_mine",
      sortBy: "kills" as const,
    };
    expect(scanBody(filters, 3)).toEqual({
      page: 3, levelMin: 5, levelMax: 20, minAgeDays: 7, gender: "female", sameSector: true, onlineOnly: true,
      excludeWatchlist: true, excludeStaff: true, attackableOnly: true, syndicateFilter: "not_mine", sortBy: "kills",
    });
  });

  test("leaves out an account age of zero days", () => {
    expect(scanBody({ ...DEFAULT_FILTERS, minAgeDaysEnabled: true }, 1)).not.toHaveProperty("minAgeDays");
  });
});

describe("startingFilters", () => {
  test("turns the level filter on for the level in the link", () => {
    expect(startingFilters("24")).toMatchObject({ levelEnabled: true, levelMin: 24, levelMax: 24 });
  });

  test.each([undefined, "", "abc", "0", "501"])("ignores %s", (level) => {
    expect(startingFilters(level)).toEqual(DEFAULT_FILTERS);
  });
});

describe("scanProblem", () => {
  const withLevels = (levelMin: number, levelMax: number) => ({ ...DEFAULT_FILTERS, levelEnabled: true, levelMin, levelMax });

  test("accepts a good range and ignores a range that is off", () => {
    expect(scanProblem(withLevels(5, 5))).toBeNull();
    expect(scanProblem({ ...withLevels(9, 2), levelEnabled: false })).toBeNull();
  });

  test("explains a range that is backwards or out of bounds", () => {
    expect(scanProblem(withLevels(9, 2))).toMatch(/lower/);
    expect(scanProblem(withLevels(1, 600))).toMatch(/1 to 500/);
    expect(scanProblem(withLevels(-3, 5))).toMatch(/1 to 500/);
  });
});

describe("saved scans", () => {
  test("fills gaps in an older save with defaults", () => {
    expect(parseSavedScan('{"onlineOnly":true}')).toEqual({ ...DEFAULT_FILTERS, onlineOnly: true });
  });

  test.each([null, "", "not json", "[]", "null", "4"])("gives null for %s", (text) => {
    expect(parseSavedScan(text)).toBeNull();
  });
});

test("counts only the filters behind the disclosure", () => {
  expect(hiddenFilterCount({ ...DEFAULT_FILTERS, onlineOnly: true, levelEnabled: true })).toBe(0);
  expect(hiddenFilterCount({ ...DEFAULT_FILTERS, sameSector: true, gender: "male", syndicateFilter: "none" })).toBe(3);
});
