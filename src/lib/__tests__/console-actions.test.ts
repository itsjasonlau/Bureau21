import { describe, expect, it } from "vitest";
import { actionBlock, fuelCostLabel, fuelNeeded } from "@/lib/console-actions";

const ready = { fuel: 10, hull: 100, credits: 100 };

describe("console action costs", () => {
  it("shows what the server charges", () => {
    expect([fuelNeeded("mine"), fuelNeeded("patrol"), fuelNeeded("jump"), fuelNeeded("repair")]).toEqual([1, 2, 3, 0]);
    expect(fuelCostLabel("scan")).toBe("1 fuel, 40% of the time");
    expect(fuelCostLabel("jump")).toBe("3 fuel");
  });

  it("says what is missing", () => {
    expect(actionBlock("jump", ready)).toBeNull();
    expect(actionBlock("jump", { ...ready, fuel: 2 })).toEqual({ kind: "fuel", needed: 3 });
    expect(actionBlock("patrol", { ...ready, hull: 0 })).toMatchObject({ kind: "hull" });
    expect(actionBlock("repair", { ...ready, hull: 99, fuel: 0 })).toBeNull();
    expect(actionBlock("repair", { ...ready, hull: 99, credits: 0 })).toMatchObject({ kind: "credits" });
    expect(actionBlock("repair", ready)).toEqual({ kind: "hull", message: "Hull is already full" });
  });
});
