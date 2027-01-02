import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { findPilotByCallsign } from "@/lib/callsign";
import type { Db } from "@/lib/economy";
import { sameText } from "@/lib/same-text";

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });

describe("sameText", () => {
  it("takes wildcards as plain letters", () => {
    expect(sameText("J%")).toEqual({ equals: "J\\%", mode: "insensitive" });
    expect(sameText("a_b\\")).toEqual({ equals: "a\\_b\\\\", mode: "insensitive" });
    expect(sameText("Nova-21")).toEqual({ equals: "Nova-21", mode: "insensitive" });
  });

  it("is what transfers and messages use to find a pilot", async () => {
    const findMany = vi.fn(async (_query: unknown) => []);

    await findPilotByCallsign({ pilotState: { findMany } } as unknown as Db, " a_b ");

    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { callsign: sameText("a_b") } });
  });

  it("is used by every case-insensitive exact lookup", () => {
    const raw = sourceFiles("src").filter((path) => !path.endsWith("same-text.ts") && /equals:[^}]*mode: "insensitive"/.test(readFileSync(path, "utf8")));

    expect(raw).toEqual([]);
  });
});
