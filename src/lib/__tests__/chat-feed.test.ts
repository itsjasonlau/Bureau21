import { beforeEach, describe, expect, it, vi } from "vitest";

interface Row {
  id: string;
  body: string;
  createdAt: Date;
  author: { id: string; name: string };
}

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), getBlockedUserIds: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { chatMessage: { findMany: mocks.findMany } } }));
vi.mock("@/lib/comms-block", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/comms-block")>()),
  getBlockedUserIds: mocks.getBlockedUserIds,
}));

import { CHAT_HISTORY_SIZE, loadChatFeed } from "@/lib/chat-feed";

let table: Row[] = [];

function say(authorId: string, count = 1) {
  for (let i = 0; i < count; i++) {
    const n = table.length + 1;
    table = [
      ...table,
      { id: `m${n}`, body: `${authorId} ${n}`, createdAt: new Date(n * 1000), author: { id: authorId, name: authorId } },
    ];
  }
}

interface Query {
  cursor?: { id: string };
  orderBy: [{ createdAt: "asc" | "desc" }, unknown];
  take: number;
  where?: { authorId?: { notIn: string[] } };
}

beforeEach(() => {
  table = [];
  mocks.findMany.mockReset();
  mocks.getBlockedUserIds.mockReset().mockResolvedValue(new Set(["pest"]));
  mocks.findMany.mockImplementation(async ({ cursor, orderBy, take, where }: Query) => {
    const hidden = where?.authorId?.notIn ?? [];
    const rows = table.filter((m) => !hidden.includes(m.author.id));
    if (cursor) return rows.slice(rows.findIndex((m) => m.id === cursor.id) + 1).slice(0, take);
    return orderBy[0].createdAt === "desc" ? [...rows].reverse().slice(0, take) : rows.slice(0, take);
  });
});

const authors = (messages: { author: { id: string } }[]) => new Set(messages.map((m) => m.author.id));

describe("loadChatFeed", () => {
  it("hides a blocked author's messages from the history, and fills the page with older ones", async () => {
    say("friend", 80);
    say("pest", 70);

    const feed = await loadChatFeed("viewer", null);

    expect(authors(feed.messages)).toEqual(new Set(["friend"]));
    expect(feed.messages).toHaveLength(CHAT_HISTORY_SIZE);
    expect(feed.messages.at(-1)?.id).toBe("m80");
    expect(feed.cursor).toBe("m150");
  });

  it("moves the cursor past hidden messages so a flood cannot stall the feed", async () => {
    say("friend");
    say("pest", CHAT_HISTORY_SIZE * 2);
    say("friend");

    let cursor: string | null = "m1";
    const seen: string[] = [];
    for (let poll = 0; poll < 3; poll++) {
      const feed = await loadChatFeed("viewer", cursor);
      expect(feed.cursor).not.toBe(cursor);
      cursor = feed.cursor;
      seen.push(...feed.messages.map((m) => m.id));
    }

    expect(seen).toEqual(["m122"]);
  });

  it("does not skip a message when the cursor itself is from a blocked author", async () => {
    say("pest");
    say("friend");

    const feed = await loadChatFeed("viewer", "m1");

    expect(feed.messages.map((m) => m.id)).toEqual(["m2"]);
  });

  it("keeps the cursor on an idle poll and costs one message query", async () => {
    say("friend", 3);

    expect(await loadChatFeed("viewer", "m3")).toEqual({ messages: [], cursor: "m3" });
    expect(mocks.findMany).toHaveBeenCalledTimes(1);
  });

  it("loads the history with one message query when nothing is hidden", async () => {
    say("friend", 3);

    const feed = await loadChatFeed("viewer", null);

    expect(feed.messages.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);
    expect(mocks.findMany).toHaveBeenCalledTimes(1);
  });
});
