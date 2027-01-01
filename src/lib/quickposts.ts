import { createHash, randomBytes } from "crypto";
import { getBlockedUserIds, isCommsBlocked } from "@/lib/comms-block";
import { prisma } from "@/lib/prisma";

const INBOX_SIZE = 50;
const OUTBOX_SIZE = 20;

/**
 * Posts submitted to someone who has blocked the sender are stored under this
 * id prefix. No recipient query ever returns one, even after an unblock. The
 * sender still sees it in their own list, because its absence would reveal
 * the block. Ordinary ids are cuids, which cannot contain a hyphen.
 */
const WITHHELD_PREFIX = "withheld-";

/** Shown after every submission, blocked or not. */
export const SUBMITTED_NOTICE =
  "Quick post submitted. Pilots choose who can reach them, so delivery is not confirmed.";

/** Where-clause for everything a recipient may see. */
export function deliveredTo(userId: string, blocked: ReadonlySet<string> = new Set()) {
  return {
    toId: userId,
    NOT: { id: { startsWith: WITHHELD_PREFIX } },
    ...(blocked.size > 0 ? { fromId: { notIn: [...blocked] } } : {}),
  };
}

const outboxSelect = {
  id: true,
  body: true,
  createdAt: true,
  to: { select: { id: true, name: true, pilotState: { select: { characterSlug: true } } } },
} as const;

interface OutboxRow {
  id: string;
  body: string;
  createdAt: Date;
  to: { id: string; name: string | null; pilotState: { characterSlug: string } | null };
}

/** What a sender may see: an opaque id and no read state, so every post looks alike. */
function forSender(post: OutboxRow): OutboxRow {
  return {
    id: createHash("sha256").update(post.id).digest("hex").slice(0, 24),
    body: post.body,
    createdAt: post.createdAt,
    to: post.to,
  };
}

export async function loadQuickPosts(userId: string) {
  const blocked = await getBlockedUserIds(userId);
  const [received, sent] = await Promise.all([
    prisma.quickPost.findMany({
      where: deliveredTo(userId, blocked),
      orderBy: { createdAt: "desc" },
      take: INBOX_SIZE,
      include: { from: { select: { id: true, name: true, pilotState: { select: { characterSlug: true } } } } },
    }),
    prisma.quickPost.findMany({
      where: { fromId: userId },
      orderBy: { createdAt: "desc" },
      take: OUTBOX_SIZE,
      select: outboxSelect,
    }),
  ]);

  return { received, sent: sent.map(forSender), unread: received.filter((post) => !post.read).length };
}

export async function submitQuickPost(fromId: string, toId: string, body: string): Promise<OutboxRow> {
  const withheld = await isCommsBlocked(toId, fromId);
  const post = await prisma.quickPost.create({
    data: {
      ...(withheld ? { id: `${WITHHELD_PREFIX}${randomBytes(12).toString("hex")}` } : {}),
      fromId,
      toId,
      body,
    },
    select: outboxSelect,
  });
  return forSender(post);
}

/** Mark the visible inbox read. Hidden posts keep their state for after an unblock. */
export async function markInboxRead(userId: string): Promise<void> {
  const blocked = await getBlockedUserIds(userId);
  await prisma.quickPost.updateMany({
    where: { ...deliveredTo(userId, blocked), read: false },
    data: { read: true },
  });
}
