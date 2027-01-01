import { EconomyError, economyErrorResponse, economyTx, guardedPilotUpdate } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import {
  HERO_DUPLICATE_XP,
  HERO_MAX_ROSTER,
  applyHeroXpProgression,
} from "@/lib/hero-data";
import { hktDayStart } from "@/lib/hkt";
import { mechaOffer } from "@/lib/mecha-offer";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

/** `day` is the HKT day of the set the player was looking at. */
const pickSchema = z.object({
  heroSlug: z.string().min(1).max(40),
  day: z.iso.date(),
});

const ALREADY_PICKED = "You have already picked a mecha today. New ones come at midnight Hong Kong time.";

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("hero-pack", auth.userId);
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const parsed = pickSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Reload the page to see today's mechas." }, { status: 400 });
  }

  const userId = auth.userId;
  const pilot = await getOrCreatePilotState(userId, auth.name);
  const now = new Date();
  const dayStart = hktDayStart(now);
  const rosterFull = `Your roster is full (${HERO_MAX_ROSTER} max). Release a mecha first.`;

  // The set is worked out here, so a request can only ask for one of today's three.
  const offer = mechaOffer(now);
  if (parsed.data.day !== offer.day) {
    return NextResponse.json({ error: "A new day has started, so here are the new mechas." }, { status: 409 });
  }
  const template = offer.mechas.find((mecha) => mecha.slug === parsed.data.heroSlug);
  if (!template) {
    return NextResponse.json({ error: "That mecha is not one of today's three." }, { status: 400 });
  }

  // Friendly early exits; the authoritative checks run inside the transaction below.
  if (pilot.lastPackAt && pilot.lastPackAt >= dayStart) {
    return NextResponse.json({ error: ALREADY_PICKED }, { status: 429 });
  }

  // Check roster cap
  const rosterCount = await prisma.playerHero.count({
    where: { pilotId: pilot.id },
  });
  if (rosterCount >= HERO_MAX_ROSTER) {
    return NextResponse.json({ error: rosterFull }, { status: 409 });
  }

  try {
    const { heroRecord, isNew } = await economyTx(async (tx) => {
      // Claim the day first, guarded. This also row-locks the pilot, so
      // parallel picks queue up and only the first one of the day gets through.
      const claimed = await guardedPilotUpdate(
        tx,
        userId,
        { OR: [{ lastPackAt: null }, { lastPackAt: { lt: dayStart } }] },
        { lastPackAt: now }
      );
      if (!claimed) throw new EconomyError(ALREADY_PICKED, 429);

      const roster = await tx.playerHero.count({ where: { pilotId: pilot.id } });
      if (roster >= HERO_MAX_ROSTER) throw new EconomyError(rosterFull, 409);

      const existing = await tx.playerHero.findFirst({
        where: { pilotId: pilot.id, heroSlug: template.slug },
      });

      if (existing) {
        const progressed = applyHeroXpProgression(existing.xp + HERO_DUPLICATE_XP, existing.level);
        const updatedHero = await tx.playerHero.update({
          where: { id: existing.id },
          data: { xp: progressed.xp, level: progressed.level },
        });
        return { heroRecord: updatedHero, isNew: false };
      }

      const createdHero = await tx.playerHero.create({
        data: {
          pilotId: pilot.id,
          heroSlug: template.slug,
          level: 1,
          xp: 0,
          active: false,
        },
      });
      return { heroRecord: createdHero, isNew: true };
    });

    return NextResponse.json({
      hero: { ...heroRecord, createdAt: heroRecord.createdAt.toISOString() },
      template,
      isNew,
      xpGain: isNew ? 0 : HERO_DUPLICATE_XP,
    });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
