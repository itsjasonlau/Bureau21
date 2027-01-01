import { EconomyError, economyErrorResponse, economyTx } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { lockOwnSyndicate } from "@/lib/syndicate-server";
import { NextResponse } from "next/server";
import { z } from "zod";

const transferSchema = z.object({ targetPilotId: z.string().min(1).max(64) });

/** POST: hand leadership to another member. Leader only. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("syndicate-transfer", auth.userId);
  if (limited) return limited;

  const parsed = transferSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const { targetPilotId } = parsed.data;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  if (targetPilotId === pilot.id) {
    return NextResponse.json({ error: "You already lead this syndicate." }, { status: 400 });
  }

  try {
    await economyTx(async (tx) => {
      const syndicate = await lockOwnSyndicate(tx, pilot.id);
      if (!syndicate) throw new EconomyError("You are not in a syndicate.");
      if (syndicate.leaderId !== pilot.id) throw new EconomyError("Only the leader can transfer leadership.", 403);

      const target = await tx.syndicateMember.findUnique({ where: { pilotId: targetPilotId } });
      if (target?.syndicateId !== syndicate.id) {
        throw new EconomyError("That pilot is not a member of your syndicate.", 404);
      }

      await tx.syndicate.update({ where: { id: syndicate.id }, data: { leaderId: targetPilotId } });
      await tx.syndicateMember.update({ where: { pilotId: pilot.id }, data: { role: "member" } });
      await tx.syndicateMember.update({ where: { pilotId: targetPilotId }, data: { role: "leader" } });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
