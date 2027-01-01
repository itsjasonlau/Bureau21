import { describe, expect, it } from "vitest";
import { creditsHeadroom, INT32_MAX } from "@/lib/int32";

describe("creditsHeadroom", () => {
  it("pays the full amount when it fits in an Int32", () => {
    expect(creditsHeadroom(1_000, 500)).toBe(500);
  });

  it("caps the payout so the balance never passes INT32_MAX", () => {
    expect(creditsHeadroom(INT32_MAX - 10, 50_000_000)).toBe(10);
    expect(creditsHeadroom(INT32_MAX, 1)).toBe(0);
  });

  it("never returns a negative amount", () => {
    expect(creditsHeadroom(100, -5)).toBe(0);
  });
});
