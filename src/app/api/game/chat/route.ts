import { loadChatFeed } from "@/lib/chat-feed";
import { prisma } from "@/lib/prisma";
import { releaseClaim, tooManyRequests, tryClaim } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";

const CHAT_COOLDOWN_MS = 3_000;

const messageSchema = z.object({
  body: z.string().min(1).max(500),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Message too short or too long." }, { status: 400 });
  }

  // One message per 3 seconds. claimOnce is an atomic insert on a unique
  // token, so parallel requests cannot all pass a read-then-write check.
  const claim = await tryClaim(`chat:${auth.userId}`, CHAT_COOLDOWN_MS);
  if (!claim.claimed) {
    const waitSeconds = Math.max(1, Math.ceil(claim.retryAfterMs / 1000));
    return tooManyRequests(`Slow down. Wait ${waitSeconds}s.`, claim.retryAfterMs);
  }

  let message;
  try {
    message = await prisma.chatMessage.create({
      data: {
        authorId: auth.userId,
        body: parsed.data.body.trim(),
      },
      include: { author: { select: { id: true, name: true, pilotState: { select: { characterSlug: true } } } } },
    });
  } catch (error) {
    // The message never posted, so don't charge the cooldown for it.
    await releaseClaim(`chat:${auth.userId}`).catch(() => undefined);
    console.error("[chat] message insert failed", { userId: auth.userId, error });
    return NextResponse.json({ error: "Message failed to send. Try again." }, { status: 500 });
  }

  return NextResponse.json({ message });
}

/** Chat ids are cuids; anything else is ignored rather than queried. */
const cursorSchema = z.string().regex(/^[a-z0-9]{8,40}$/i);

const ONLINE_WINDOW_MS = 5 * 60 * 1000;

/**
 * Pilots active in the last 5 minutes. The same for every reader, so it is
 * shared across requests for 30s instead of counted on every 5s poll.
 */
const getOnlineCount = unstable_cache(
  () =>
    prisma.pilotState.count({
      where: { lastActionAt: { gte: new Date(Date.now() - ONLINE_WINDOW_MS) } },
    }),
  ["chat-online-count-v1"],
  { revalidate: 30 }
);

/**
 * GET                 newest 60 messages, oldest first.
 * GET ?after=<id>     only messages newer than <id> (oldest first, at most 60).
 *
 * `cursor` in the response is the value to send as `after` next time. It can be
 * newer than the last message returned when newer ones were hidden by a block.
 * An idle poll costs two small indexed queries.
 */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const afterParam = new URL(request.url).searchParams.get("after");
  const after = afterParam && cursorSchema.safeParse(afterParam).success ? afterParam : null;

  const [feed, onlineCount] = await Promise.all([loadChatFeed(auth.userId, after), getOnlineCount()]);

  return NextResponse.json(
    { ...feed, onlineCount },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
