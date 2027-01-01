import { getBlockedUserIds, visibleAuthors } from "@/lib/comms-block";
import { prisma } from "@/lib/prisma";

export const CHAT_HISTORY_SIZE = 60;

const messageSelect = {
  id: true,
  body: true,
  createdAt: true,
  author: { select: { id: true, name: true, pilotState: { select: { characterSlug: true } } } },
} as const;

const NEWEST_FIRST = [{ createdAt: "desc" as const }, { id: "desc" as const }];
const OLDEST_FIRST = [{ createdAt: "asc" as const }, { id: "asc" as const }];

function findNewest(blocked: ReadonlySet<string>) {
  return prisma.chatMessage.findMany({
    where: visibleAuthors(blocked),
    orderBy: NEWEST_FIRST,
    take: CHAT_HISTORY_SIZE,
    select: messageSelect,
  });
}

function findAfter(after: string) {
  return prisma.chatMessage.findMany({
    cursor: { id: after },
    skip: 1,
    orderBy: OLDEST_FIRST,
    take: CHAT_HISTORY_SIZE,
    select: messageSelect,
  });
}

export type ChatFeedMessage = Awaited<ReturnType<typeof findAfter>>[number];

export interface ChatFeed {
  /** Oldest first, without pilots the viewer has blocked. */
  messages: ChatFeedMessage[];
  /** Newest message examined, hidden ones included. Poll with this next. */
  cursor: string | null;
}

/**
 * The newest messages, or those after a cursor.
 *
 * Blocked authors are dropped after the query, and the cursor is taken from
 * the unfiltered page. Filtering inside the cursor query would go wrong twice:
 * a page of hidden messages would leave the client polling the same spot, and
 * `skip: 1` would drop a real message whenever the cursor row is itself hidden.
 */
export async function loadChatFeed(viewerId: string, after: string | null): Promise<ChatFeed> {
  const nobody: ReadonlySet<string> = new Set();
  const [blocked, page] = await Promise.all([
    getBlockedUserIds(viewerId),
    after ? findAfter(after) : findNewest(nobody).then((newest) => newest.reverse()),
  ]);

  const cursor = page.at(-1)?.id ?? after;
  const visible = page.filter((message) => !blocked.has(message.author.id));
  if (after || visible.length === page.length) return { messages: visible, cursor };

  // Some of the history was hidden: fill the page with older visible messages.
  return { messages: (await findNewest(blocked)).reverse(), cursor };
}
