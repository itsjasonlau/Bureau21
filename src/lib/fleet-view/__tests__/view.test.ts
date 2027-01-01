import { describe, expect, it } from "vitest";
import { HOLDINGS, NO_SHIPS } from "@/lib/fleet/config";
import { resolveBattle } from "@/lib/fleet/battle";
import type { BattleReportView } from "@/lib/fleet/types";
import { describeShips, formatCountdown, formatDuration, formatMoment, formatTons } from "@/lib/fleet-view/format";
import { pointAlong, TALL_CHART, WIDE_CHART } from "@/lib/fleet-view/map-layout";
import { summarizeReport } from "@/lib/fleet-view/report";
import { RequestKeys } from "@/lib/fleet-view/request-keys";

const SECOND = 1000;
const HOUR = 3600 * SECOND;

describe("format", () => {
  it("counts down in the two largest units and stops at zero", () => {
    expect(formatCountdown(50 * HOUR)).toBe("2d 2h");
    expect(formatCountdown(3 * HOUR + 5 * 60 * SECOND)).toBe("3h 05m");
    expect(formatCountdown(12 * 60 * SECOND + 400)).toBe("12m 01s");
    expect(formatCountdown(-5)).toBe("0s");
  });

  it("writes durations and amounts in words", () => {
    expect(formatDuration(45 * 60 * SECOND)).toBe("45 minutes");
    expect(formatDuration(HOUR)).toBe("1 hour");
    expect(formatDuration(2 * HOUR + 60 * SECOND)).toBe("2 hours 1 minute");
    expect(formatTons(1)).toBe("1 ton");
    expect(describeShips({ clerk: 1200, bailiff: 1, inspector: 0 })).toBe("1,200 Clerks, 1 Bailiff");
  });

  it("names days on the Hong Kong calendar", () => {
    const now = Date.parse("2027-01-05T15:30:00Z"); // 23:30 HKT
    expect(formatMoment(now, now)).toBe("today at 23:30 HKT");
    expect(formatMoment(now + HOUR, now)).toBe("tomorrow at 00:30 HKT");
    expect(formatMoment(now - 24 * HOUR, now)).toBe("yesterday at 23:30 HKT");
    expect(formatMoment(now + 72 * HOUR, now)).toBe("Fri 8 Jan at 23:30 HKT");
  });
});

describe("RequestKeys", () => {
  const make = () => {
    let next = 0;
    return new RequestKeys(() => `key-${(next += 1)}`);
  };

  it("keeps the key while the outcome is unknown", () => {
    const keys = make();
    const body = { ore: 5 };
    expect(keys.keyFor("smelt", body)).toBe("key-1");
    for (const status of [null, 500, 503, 429]) keys.settle("smelt", body, status);
    expect(keys.keyFor("smelt", { ore: 5 })).toBe("key-1");
  });

  it("uses a new key after an answer, and for a different command", () => {
    const keys = make();
    expect(keys.keyFor("smelt", { ore: 5 })).toBe("key-1");
    expect(keys.keyFor("smelt", { ore: 6 })).toBe("key-2");
    keys.settle("smelt", { ore: 5 }, 200);
    expect(keys.keyFor("smelt", { ore: 5 })).toBe("key-3");
    keys.settle("smelt", { ore: 6 }, 409);
    expect(keys.keyFor("smelt", { ore: 6 })).toBe("key-4");
  });
});

describe("summarizeReport", () => {
  const outcome = resolveBattle({
    attacker: { clerk: 400, bailiff: 40, inspector: 20 },
    defender: { clerk: 50, bailiff: 5, inspector: 2 },
    seed: "report",
  });
  const report: BattleReportView = {
    ...outcome, id: "1", kind: "invasion", place: "Tithe Mine", attackerName: "Ada", defenderName: "Brin", you: "defender",
    happenedAt: "2027-01-05T12:00:00Z", landTaken: true, alloyRecovered: 0, creditsGained: 0, oreGained: 0, seen: false,
  };

  it("tells the story from the viewer's side", () => {
    const lost = summarizeReport(report);
    expect(lost).toMatchObject({ won: false, headline: "You lost Tithe Mine", fought: true });
    expect([lost.you.name, lost.them.name]).toEqual(["Brin", "Ada"]);
    expect(lost.you.rounds.at(-1)).toBe(lost.you.tonsBefore - lost.you.tonsLost);
    expect(summarizeReport({ ...report, you: "attacker" })).toMatchObject({ won: true, headline: "You took Tithe Mine" });
  });

  it("knows when nobody fought", () => {
    const empty = resolveBattle({ attacker: { ...NO_SHIPS, clerk: 100 }, defender: NO_SHIPS, seed: "x" });
    expect(summarizeReport({ ...report, ...empty }).fought).toBe(false);
  });
});

describe("land chart", () => {
  it.each([["wide", WIDE_CHART], ["tall", TALL_CHART]])("%s drawing has every holding once, inside the frame", (_name, chart) => {
    expect(chart.plots.map((plot) => plot.key).sort()).toEqual(HOLDINGS.map((h) => h.key).sort());
    for (const plot of chart.plots) {
      for (const [x, y] of [...plot.outline, plot.mark]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(chart.width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(chart.height);
      }
    }
  });

  it("finds points along a bent line and clamps the ends", () => {
    const line = [[0, 0], [10, 0], [10, 30]] as const;
    expect(pointAlong(line, 0.5)).toEqual([10, 10]);
    expect(pointAlong(line, -1)).toEqual([0, 0]);
    expect(pointAlong(line, 2)).toEqual([10, 30]);
  });
});
