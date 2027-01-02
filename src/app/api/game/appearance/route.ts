import { CallsignTakenError, callsignSchema, claimCallsign } from "@/lib/callsign";
import { EconomyError, economyErrorResponse, economyTx, guardedPilotUpdate } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { invalidateStanding } from "@/lib/standing";
import { starterCharacters } from "@/lib/starter-characters";
import { NextResponse } from "next/server";
import { z } from "zod";

const APPEARANCE_CHANGE_COST = 100;

/** An account with no password came from Google, so its first name must be typed here and never kept. */
async function mustChooseName(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { hashedPassword: true } });
  return !user?.hashedPassword;
}

const schema = z.object({
  characterSlug: z.string().min(2).max(64),
  callsign: callsignSchema.optional(),
  gender: z.enum(["male", "female", "non-binary", "unspecified"]).optional(),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const userId = auth.userId;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    const callsignIssue = parsed.error.issues.find((issue) => issue.path[0] === "callsign");
    return NextResponse.json(
      { error: callsignIssue?.message ?? "Invalid appearance payload." },
      { status: 400 }
    );
  }

  const { characterSlug, callsign, gender } = parsed.data;

  const validSlug = starterCharacters.some((c) => c.slug === characterSlug);
  if (!validSlug) {
    return NextResponse.json({ error: "That pilot does not exist. Pick another." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(userId, auth.name);
  if (!callsign && pilot.appearanceNeedsSetup && (await mustChooseName(userId))) {
    return NextResponse.json({ error: "Choose a pilot name to continue." }, { status: 400 });
  }

  const changeCost = pilot.appearanceSelections === 0 ? 0 : APPEARANCE_CHANGE_COST;
  const insufficientCredits = `Not enough credits. ${APPEARANCE_CHANGE_COST} credits required for appearance change.`;
  if (pilot.credits < changeCost) {
    return NextResponse.json({ error: insufficientCredits }, { status: 402 });
  }

  try {
    const updated = await economyTx(async (tx) => {
      // The price depends on appearanceSelections, so both it and the balance
      // are re-checked in the write itself: parallel requests cannot all
      // claim the free first selection or overdraw.
      const row = await guardedPilotUpdate(
        tx,
        userId,
        { appearanceSelections: pilot.appearanceSelections, credits: { gte: changeCost } },
        {
          characterSlug,
          appearanceSelections: { increment: 1 },
          appearanceNeedsSetup: false,
          credits: { decrement: changeCost },
          ...(gender ? { gender } : {}),
        }
      );
      if (!row) throw new EconomyError("Appearance could not be updated. Refresh and try again.", 409);

      if (callsign && callsign !== row.callsign) {
        // Same rules as the settings rename: unique ignoring case, and
        // User.name kept in step with the callsign.
        await claimCallsign(tx, callsign, userId);
        await tx.pilotState.update({ where: { userId }, data: { callsign } });
        await tx.user.update({ where: { id: userId }, data: { name: callsign } });
      }

      return row;
    });

    // session.user.name comes from the cached standing; refresh it now.
    if (callsign) invalidateStanding(userId);
    return NextResponse.json({
      characterSlug: updated.characterSlug,
      credits: updated.credits,
      appearanceSelections: updated.appearanceSelections,
      appearanceNeedsSetup: updated.appearanceNeedsSetup,
      spentCredits: changeCost,
      nextChangeCost: APPEARANCE_CHANGE_COST,
    });
  } catch (error) {
    if (error instanceof CallsignTakenError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return economyErrorResponse(error);
  }
}
