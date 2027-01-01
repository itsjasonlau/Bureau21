import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation } from "@/lib/prisma-errors";

/**
 * Comms blocks are Watchlist rows with `blockComms` set. A block is one way:
 * the owner stops seeing the target's chat, board posts and QuickPosts, and
 * the target cannot reach the owner by QuickPost. The target is never told,
 * so nothing here may leak into a response the target can read.
 */

/** User ids the viewer has blocked. One lookup on the pilotId index. */
export async function getBlockedUserIds(viewerId: string): Promise<Set<string>> {
  const rows = await prisma.watchlist.findMany({
    where: { pilot: { userId: viewerId }, blockComms: true },
    select: { targetPilot: { select: { userId: true } } },
  });
  return new Set(rows.map((row) => row.targetPilot.userId));
}

/** Where-clause part for tables with an `authorId`. Empty when nobody is blocked. */
export function visibleAuthors(blocked: ReadonlySet<string>): { authorId?: { notIn: string[] } } {
  return blocked.size > 0 ? { authorId: { notIn: [...blocked] } } : {};
}

/** True when `ownerId` has blocked `targetId`. */
export async function isCommsBlocked(ownerId: string, targetId: string): Promise<boolean> {
  const row = await prisma.watchlist.findFirst({
    where: { pilot: { userId: ownerId }, targetPilot: { userId: targetId }, blockComms: true },
    select: { id: true },
  });
  return row !== null;
}

export interface BlockedPilot {
  userId: string;
  callsign: string;
}

export async function listBlockedPilots(ownerId: string): Promise<BlockedPilot[]> {
  const rows = await prisma.watchlist.findMany({
    where: { pilot: { userId: ownerId }, blockComms: true },
    select: { targetPilot: { select: { userId: true, callsign: true } } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => row.targetPilot);
}

interface Player {
  id: string;
  name: string | null;
}

/**
 * Block a player, adding the watchlist row when there is none. Deliberately
 * ignores the watchlist size limit: a full list must never stop a block.
 * Watchlist rows join pilots, so a target with no pilot yet gets one.
 */
export async function blockPlayer(owner: Player, target: Player): Promise<void> {
  const [pilot, targetPilot] = await Promise.all([
    getOrCreatePilotState(owner.id, owner.name),
    getOrCreatePilotState(target.id, target.name),
  ]);
  const pair = { pilotId: pilot.id, targetPilotId: targetPilot.id };

  try {
    await prisma.watchlist.upsert({
      where: { pilotId_targetPilotId: pair },
      create: { ...pair, blockComms: true },
      update: { blockComms: true },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    await prisma.watchlist.updateMany({ where: pair, data: { blockComms: true } });
  }
}

/** Lift a block. The pilot stays on the watchlist. */
export async function unblockPlayer(ownerId: string, targetId: string): Promise<void> {
  await prisma.watchlist.updateMany({
    where: { pilot: { userId: ownerId }, targetPilot: { userId: targetId } },
    data: { blockComms: false },
  });
}
