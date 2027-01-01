import { describe, expect, test } from "vitest";
import { formatGameDate, formatGameDateTime, formatGameShortDate, formatGameTime, formatSignedStat, formatStat } from "./format";

// 2026-11-18 18:30 UTC is 2026-11-19 02:30 in Hong Kong.
const LATE_UTC = "2026-11-18T18:30:00.000Z";

describe("game date formatting", () => {
  test("renders dates on the Hong Kong calendar day, not the UTC or local one", () => {
    expect(formatGameDate(LATE_UTC)).toBe("11/19/2026");
    expect(formatGameShortDate(LATE_UTC)).toBe("Nov 19");
  });

  test("renders times in HKT with a fixed en-US shape", () => {
    expect(formatGameTime(LATE_UTC)).toBe("02:30 AM");
    expect(formatGameDateTime(LATE_UTC)).toBe("Nov 19, 02:30 AM");
  });

  test("accepts Date objects and epoch milliseconds", () => {
    const date = new Date(LATE_UTC);
    expect(formatGameDate(date)).toBe("11/19/2026");
    expect(formatGameDate(date.getTime())).toBe("11/19/2026");
  });

  test("returns a dash for an invalid date instead of throwing", () => {
    expect(formatGameDate("not a date")).toBe("—");
  });
});

describe("stat formatting", () => {
  test("hides floating point noise and keeps small confidence changes", () => {
    expect(formatSignedStat(5.05 - 5)).toBe("+0.05");
    expect(formatSignedStat(-0.0125)).toBe("-0.0125");
    expect(formatSignedStat(0)).toBe("0");
    expect(formatStat(5.1499999999999995)).toBe("5.15");
    expect(formatStat(50)).toBe("50");
  });
});
