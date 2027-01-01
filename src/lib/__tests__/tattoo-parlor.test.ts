import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ credits: 0, characterSlug: "base-red" }));

/** Evaluates the guard at write time, as the SQL WHERE does. */
vi.mock("@/lib/prisma", () => ({
  prisma: {
    pilotState: {
      updateManyAndReturn: vi.fn(async ({ where, data }) => {
        const [, guard] = where.AND;
        if (db.credits < guard.credits.gte || db.characterSlug === guard.characterSlug.not) return [];
        db.credits -= data.credits.decrement;
        db.characterSlug = data.characterSlug;
        return [{ ...db }];
      }),
    },
  },
}));

import { buyAppearance, TATTOO_COST } from "@/lib/tattoo-parlor";

beforeEach(() => {
  db.credits = TATTOO_COST;
  db.characterSlug = "base-red";
});

describe("buyAppearance", () => {
  it("charges once when parallel requests race for the same credits", async () => {
    const results = await Promise.all(["base-onyx", "base-yellow", "base-green"].map((slug) => buyAppearance("u1", slug)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(db.credits).toBe(0);
  });

  it("does not charge for the current look, an unknown look or without the credits", async () => {
    expect(await buyAppearance("u1", "base-red")).toBe(false);
    expect(await buyAppearance("u1", "nope")).toBe(false);
    db.credits = TATTOO_COST - 1;
    expect(await buyAppearance("u1", "base-onyx")).toBe(false);
    expect(db).toEqual({ credits: TATTOO_COST - 1, characterSlug: "base-red" });
  });
});
