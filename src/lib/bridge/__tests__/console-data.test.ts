import { describe, expect, it } from "vitest";
import type { DailyContractView } from "@/lib/daily-contracts";
import { withPayload, type ConsoleData } from "@/lib/bridge/console-data";

const contract: DailyContractView = {
  id: "c1", key: "scan", name: "Sensor Sweep", description: "Run 10 deep scans.",
  currentCount: 0, targetCount: 10, rewardXp: 50, rewardCredits: 150, status: "in_progress",
};
const empty: ConsoleData<{ fuel: number }, { id: string }> = { state: null, missions: [], dailyContracts: [] };

describe("withPayload", () => {
  it("shows today's contracts from the first load, before any console action", () => {
    const firstLoad = { state: { fuel: 10 }, missions: [{ id: "m1" }], dailyContracts: [contract] };
    expect(withPayload(empty, firstLoad)).toEqual(firstLoad);
  });

  it("keeps what an answer leaves out", () => {
    const loaded = withPayload(empty, { state: { fuel: 10 }, missions: [{ id: "m1" }], dailyContracts: [contract] });
    const after = withPayload(loaded, { state: { fuel: 9 } });
    expect(after).toEqual({ ...loaded, state: { fuel: 9 } });
  });
});
