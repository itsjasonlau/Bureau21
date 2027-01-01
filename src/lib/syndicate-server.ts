import type { Db } from "@/lib/economy";

/**
 * The pilot's syndicate, row-locked for the rest of the transaction, or null.
 * Leaving and transferring leadership both start here, so the leader and
 * member checks that follow cannot be changed by the other one.
 */
export async function lockOwnSyndicate(tx: Db, pilotId: string) {
  const membership = await tx.syndicateMember.findUnique({ where: { pilotId } });
  if (!membership) return null;
  await tx.$queryRaw`SELECT "id" FROM "Syndicate" WHERE "id" = ${membership.syndicateId} FOR UPDATE`;
  // Re-read under the lock: a parallel request may have removed the pilot meanwhile.
  const current = await tx.syndicateMember.findUnique({ where: { pilotId } });
  if (current?.syndicateId !== membership.syndicateId) return null;
  return tx.syndicate.findUnique({ where: { id: membership.syndicateId } });
}

/** Include for a syndicate shown to its own members, callsigns and all. */
export const OWN_SYNDICATE_INCLUDE = {
  members: {
    orderBy: { joinedAt: "asc" },
    select: { pilotId: true, role: true, pilot: { select: { userId: true, callsign: true, characterSlug: true } } },
  },
} as const;

interface OwnSyndicateRow {
  id: string;
  name: string;
  tag: string;
  description: string;
  treasury: number;
  leaderId: string;
  members: { pilotId: string; role: string; pilot: { userId: string; callsign: string; characterSlug: string } }[];
}

/** The shape the Syndicate Row client expects for the pilot's own syndicate. */
export function toOwnSyndicateView(syndicate: OwnSyndicateRow) {
  const { id, name, tag, description, treasury, leaderId } = syndicate;
  return {
    id, name, tag, description, treasury, leaderId,
    memberCount: syndicate.members.length,
    members: syndicate.members.map((m) => ({ pilotId: m.pilotId, role: m.role, ...m.pilot })),
  };
}
