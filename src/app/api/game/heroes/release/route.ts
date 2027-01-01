import { EconomyError, economyErrorResponse, economyTx } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

const releaseSchema = z.object({ heroId: z.string().min(1).max(64) });

/** POST: permanently remove one reserve mecha from the pilot's roster. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("hero-release", auth.userId);
  if (limited) return limited;

  const parsed = releaseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const { heroId } = parsed.data;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  try {
    const rosterSize = await economyTx(async (tx) => {
      // Battles and packs lock the pilot row before updating a mecha's XP, so
      // taking it here means neither can be holding the one being released.
      await tx.$queryRaw`SELECT "id" FROM "PilotState" WHERE "id" = ${pilot.id} FOR UPDATE`;

      const hero = await tx.playerHero.findFirst({ where: { id: heroId, pilotId: pilot.id } });
      if (!hero) throw new EconomyError("Mecha not found.", 404);

      // `active: false` is part of the write, so a parallel activation wins.
      const released = await tx.playerHero.deleteMany({ where: { id: heroId, pilotId: pilot.id, active: false } });
      if (released.count !== 1) throw new EconomyError("This mecha is active. Deactivate it before releasing it.", 409);

      return tx.playerHero.count({ where: { pilotId: pilot.id } });
    });
    return NextResponse.json({ releasedId: heroId, rosterSize });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
