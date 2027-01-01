import { EconomyError, economyErrorResponse, economyTx, guardedPilotUpdate, requireInventoryRoom } from "@/lib/economy";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { planMotivationSpend } from "@/lib/vitals";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { salvageOffer } from "@/lib/salvage-offer";
import { NextResponse } from "next/server";
import { z } from "zod";

const BUSY_ERROR = "Another action is still resolving. Try again.";

/**
 * Not under the old /salvage path: a page left open through a rollback must get a
 * 404 there, not the old paid draw.
 *
 * `day` is the HKT day of the items the player was looking at.
 */
const schema = z.object({
  itemName: z.string().min(1).max(60),
  day: z.iso.date(),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("salvage", auth.userId);
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Reload the page to see today's items." }, { status: 400 });
  }

  const offer = salvageOffer(new Date());
  if (parsed.data.day !== offer.day) {
    return NextResponse.json({ error: "A new day has started, so here are the new items." }, { status: 409 });
  }
  const item = offer.items.find((candidate) => candidate.name === parsed.data.itemName);
  if (!item) {
    return NextResponse.json({ error: "That item is not in the yard today." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const { price } = item;
  if (pilot.credits < price.credits) {
    return NextResponse.json({ error: `You need ${price.credits} credits for this item.` }, { status: 400 });
  }
  const spend = planMotivationSpend(pilot, price.motivation);
  if (spend.available < price.motivation) {
    return NextResponse.json({ error: `You need ${price.motivation} motivation for this item.` }, { status: 400 });
  }

  try {
    // The charge is guarded twice: credits must still cover the price, and the
    // motivation snapshot must be unchanged, so parallel requests pay once each
    // or are refused.
    const charged = await economyTx(async (tx) => {
      const row = await guardedPilotUpdate(
        tx,
        auth.userId,
        { credits: { gte: price.credits }, ...spend.guard },
        { credits: { decrement: price.credits }, ...spend.data }
      );
      if (!row) throw new EconomyError(BUSY_ERROR, 409);
      await requireInventoryRoom(tx, pilot.id);
      await tx.inventoryItem.create({
        data: {
          pilotId: pilot.id,
          name: item.name,
          type: item.type,
          tier: item.tier,
          bonusType: item.bonusType,
          bonusAmt: item.bonusAmt,
        },
      });
      return row;
    });
    await recordContractProgress(pilot.id, "salvage");

    return NextResponse.json({
      message: `${item.name} is in your inventory.`,
      credits: charged.credits,
      motivationLeft: charged.motivation,
    });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
