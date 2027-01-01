import { getOrCreatePilotState } from "@/lib/game-state";
import { EconomyError, economyErrorResponse, economyTx } from "@/lib/economy";
import { requireUser } from "@/lib/require-user";
import { recordSyndicateAction, syndicateLimitResponse } from "@/lib/syndicate-limits";
import { lockOwnSyndicate } from "@/lib/syndicate-server";
import { NextResponse } from "next/server";

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const limited = await syndicateLimitResponse("leave", auth.userId);
  if (limited) return limited;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  try {
    const disbanded = await economyTx(async (tx) => {
      const syndicate = await lockOwnSyndicate(tx, pilot.id);
      if (!syndicate) throw new EconomyError("You are not in a syndicate.");

      const memberCount = await tx.syndicateMember.count({ where: { syndicateId: syndicate.id } });
      if (syndicate.leaderId === pilot.id && memberCount > 1) {
        throw new EconomyError("Transfer leadership before leaving. You are the only leader.");
      }

      await tx.syndicateMember.delete({ where: { pilotId: pilot.id } });
      // Disband if last member
      if (memberCount === 1) await tx.syndicate.delete({ where: { id: syndicate.id } });
      return memberCount === 1;
    });

    await recordSyndicateAction("leave", auth.userId);
    return NextResponse.json({ success: true, disbanded });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
