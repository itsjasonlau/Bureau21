import { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { RaceLostError, isBusy, isRetryable, sqlState } from "@/lib/fleet/server/db";

const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError("boom", { code, clientVersion: "6.19.3", meta });

/** Copied from PrismaNeon 6.19.3 running against Postgres 17. */
const unknown = (code: string, message: string) =>
  new Prisma.PrismaClientUnknownRequestError(
    `\nInvalid \`tx.holding.update()\` invocation:\n\nError occurred during query execution:\nConnectorError(ConnectorError { user_facing_error: None, kind: QueryError(PostgresError { code: "${code}", message: "${message}", severity: "ERROR", detail: None, column: None, hint: None }), transient: false })`,
    { clientVersion: "6.19.3" },
  );

describe("sqlState", () => {
  it.each([
    ["40P01", known("P2010", { code: "40P01", message: "ERROR: deadlock detected" })],
    ["40P01", unknown("40P01", "deadlock detected")],
    ["40001", known("P2010", { code: "40001", message: "could not serialize access due to concurrent update" })],
    ["40001", known("P2034", { modelName: "Holding" })],
    ["55P03", known("P2010", { code: "55P03", message: "ERROR: canceling statement due to lock timeout" })],
    ["55P03", unknown("55P03", "canceling statement due to lock timeout")],
    ["42P01", known("P2010", { code: "42P01", message: 'relation "Holding" does not exist' })],
  ])("reads %s from what the Neon driver throws", (state, error) => {
    expect(sqlState(error)).toBe(state);
  });

  it("is not fooled by a code that only appears in the text", () => {
    expect(sqlState(unknown("22003", "value 40001 is out of range"))).toBe("22003");
    expect(sqlState(new Error('code: "40001"'))).toBeNull();
  });
});

describe("retry and busy", () => {
  it("tries lost races and missing rows again, but not a lock timeout", () => {
    for (const code of ["P2002", "P2003", "P2025", "P2034"]) expect(isRetryable(known(code))).toBe(true);
    expect(isRetryable(new RaceLostError("x"))).toBe(true);
    expect(isRetryable(unknown("55P03", "x"))).toBe(false);
  });

  it("calls only contention busy", () => {
    for (const error of [known("P2034"), unknown("40P01", "x"), unknown("55P03", "x"), known("P2028"), known("P2024")]) {
      expect(isBusy(error)).toBe(true);
    }
    for (const code of ["P2002", "P2003", "P2025"]) expect(isBusy(known(code))).toBe(false);
  });
});
