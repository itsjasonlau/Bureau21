import { economyErrorResponse } from "@/lib/economy";
import { pilotHasGodCard } from "@/lib/item-data";
import { resolveNpcFight } from "@/lib/npc-fight";
import { findOuterRingTarget, outerRingOpponent, outerRingPayout } from "@/lib/outer-ring";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { NextResponse } from "next/server";
import { z } from "zod";

// The client only names a target. Its stats and the rewards are decided here.
const schema = z.object({ targetSlug: z.string().min(1).max(40) }).strict();

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("outer-ring", auth.userId);
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  const target = parsed.success ? findOuterRingTarget(parsed.data.targetSlug) : undefined;
  if (!target) return NextResponse.json({ error: "Invalid target." }, { status: 400 });

  const pilot = await loadPilotForPlay(auth.userId, auth.name, { inventory: true });
  const districtLocked = districtLockedMessage(STATION_DISTRICT.outerRing, pilot.createdAt, new Date());
  if (districtLocked) {
    return NextResponse.json({ error: districtLocked, code: "district_locked" }, { status: 403 });
  }
  if (pilot.level < target.levelReq && !(await pilotHasGodCard(auth.userId))) {
    return NextResponse.json({ error: `${target.name} requires Level ${target.levelReq}.` }, { status: 403 });
  }

  const opponent = outerRingOpponent(target, pilot.level);
  try {
    return NextResponse.json(
      await resolveNpcFight(pilot, auth.userId, opponent, outerRingPayout(opponent.level))
    );
  } catch (error) {
    return economyErrorResponse(error);
  }
}
