import { guardedPilotUpdate } from "@/lib/economy";
import { prisma } from "@/lib/prisma";
import { starterCharacters } from "@/lib/starter-characters";

export const TATTOO_COST = 500;

/**
 * Pay for a new appearance in one guarded write. Returns false when nothing
 * was charged: unknown or current look, or not enough credits.
 */
export async function buyAppearance(userId: string, slug: string): Promise<boolean> {
  if (!starterCharacters.some((character) => character.slug === slug)) return false;
  const updated = await guardedPilotUpdate(
    prisma,
    userId,
    { credits: { gte: TATTOO_COST }, characterSlug: { not: slug } },
    { characterSlug: slug, credits: { decrement: TATTOO_COST } }
  );
  return updated !== null;
}
