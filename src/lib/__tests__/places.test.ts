import { describe, expect, it } from "vitest";
import { nearbyPlaces } from "@/lib/places";

const OLD_ACCOUNT = Infinity;

describe("nearbyPlaces", () => {
  it("lists the places of the same kind without the page itself", () => {
    const hrefs = nearbyPlaces("/primaris/refinery", OLD_ACCOUNT)?.places.map((place) => place.href);

    expect(hrefs).toEqual(["/bank", "/primaris/salvage-yard", "/primaris/pawn-shop"]);
  });

  it("leads an inner page back to the place it is in", () => {
    const hrefs = nearbyPlaces("/primaris/university/study-hall", OLD_ACCOUNT)?.places.map((place) => place.href);

    expect(hrefs).toContain("/primaris/university");
  });

  it("marks a place a new account cannot open yet", () => {
    const outerRing = nearbyPlaces("/station/academy", 0)?.places.find((place) => place.href === "/station/outer-ring");

    expect(outerRing?.closed).toMatch(/^Opens in/);
  });

  it("finds a group for every battle page", () => {
    for (const page of ["settings", "simulator", "watchlist"]) {
      expect(nearbyPlaces(`/battle/${page}`, OLD_ACCOUNT)?.title).toBe("More ways to fight");
    }
  });

  it("gives nothing for a page that stands alone", () => {
    expect(nearbyPlaces("/garden", OLD_ACCOUNT)).toBeNull();
  });
});
