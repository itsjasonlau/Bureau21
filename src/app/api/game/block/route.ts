import { blockPlayer, listBlockedPilots, unblockPlayer } from "@/lib/comms-block";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

const blockSchema = z.object({
  userId: z.string().min(1).max(64),
  blocked: z.boolean(),
});

/** The pilots the caller has blocked. */
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("block-list", auth.userId);
  if (limited) return limited;

  const pilots = await listBlockedPilots(auth.userId);
  return NextResponse.json({ pilots }, { headers: { "Cache-Control": "private, no-store" } });
}

/** Set whether the caller blocks one player. Repeating a request is harmless. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("block", auth.userId);
  if (limited) return limited;

  const parsed = blockSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const { userId, blocked } = parsed.data;

  if (userId === auth.userId) {
    return NextResponse.json({ error: "You cannot block yourself." }, { status: 400 });
  }

  if (!blocked) {
    await unblockPlayer(auth.userId, userId);
    return NextResponse.json({ blocked: false });
  }

  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
  if (!target) return NextResponse.json({ error: "Pilot not found." }, { status: 404 });

  await blockPlayer({ id: auth.userId, name: auth.name }, target);
  return NextResponse.json({ blocked: true });
}
