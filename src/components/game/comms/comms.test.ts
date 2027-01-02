import { describe, expect, it } from "vitest";
import { BOARD_SECTIONS, findBoard } from "./board-list";
import { groupByDay, layoutChat } from "./chat-layout";

const message = (id: string, authorId: string, createdAt: string) => ({ id, authorId, createdAt });

describe("board list", () => {
  it("finds each of the 14 boards once by its slug", () => {
    const slugs = BOARD_SECTIONS.flatMap((section) => section.boards.map((board) => board.slug));

    expect(slugs).toHaveLength(14);
    expect(new Set(slugs).size).toBe(14);
    for (const slug of slugs) expect(findBoard(slug)?.slug).toBe(slug);
  });

  it("does not find a board that is not there", () => {
    expect(findBoard("constructor")).toBeUndefined();
  });
});

describe("layoutChat", () => {
  it("names the pilot only on the first message of a run", () => {
    const rows = layoutChat([
      message("1", "a", "2027-01-01T04:00:00Z"),
      message("2", "a", "2027-01-01T04:01:00Z"),
      message("3", "b", "2027-01-01T04:02:00Z"),
      message("4", "a", "2027-01-01T04:03:00Z"),
    ]);

    expect(rows.map((row) => row.startsRun)).toEqual([true, false, true, true]);
  });

  it("marks a new day at midnight in Hong Kong and starts a new run there", () => {
    const rows = layoutChat([
      message("1", "a", "2027-01-01T15:59:00Z"),
      message("2", "a", "2027-01-01T16:00:00Z"),
    ]);

    expect(rows.map((row) => row.startsDay)).toEqual([true, true]);
    expect(rows[1].startsRun).toBe(true);
  });

  it("keeps one day together across midnight UTC", () => {
    const rows = layoutChat([
      message("1", "a", "2027-01-01T23:59:00Z"),
      message("2", "a", "2027-01-02T00:01:00Z"),
    ]);

    expect(rows[1]).toMatchObject({ startsDay: false, startsRun: false });
  });
});

describe("groupByDay", () => {
  it("puts the messages of one game day together, oldest day first", () => {
    const days = groupByDay([
      message("1", "a", "2027-01-01T15:59:00Z"),
      message("2", "a", "2027-01-01T16:00:00Z"),
      message("3", "b", "2027-01-01T16:01:00Z"),
    ]);

    expect(days.map((rows) => rows.map((row) => row.message.id))).toEqual([["1"], ["2", "3"]]);
  });

  it("has no days without messages", () => {
    expect(groupByDay([])).toEqual([]);
  });
});
