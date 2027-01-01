import { SMUGGLER_RUNS, smugglerFine } from "@/lib/balance";
import { guardedPilotUpdate } from "@/lib/economy";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { planMotivationSpend } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { secureRandom } from "@/lib/secure-random";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

/**
 * Not under the old /smuggler path: a page left open through a rollback must get a
 * 404 there, not the old random run.
 *
 * `fine` is the amount the player was shown, so nobody risks more than they agreed to.
 */
const schema = z.object({
  run: z.string().max(20),
  fine: z.number().int().min(0),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("smuggler", auth.userId);
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  const run = parsed.success ? SMUGGLER_RUNS.find((candidate) => candidate.key === parsed.data.run) : undefined;
  if (!parsed.success || !run) {
    return NextResponse.json({ error: "Reload the page to choose a run." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const spend = planMotivationSpend(pilot, run.motivation);
  if (spend.available < run.motivation) {
    return NextResponse.json({ error: `You need ${run.motivation} motivation for this run.` }, { status: 400 });
  }

  const fine = smugglerFine(run, pilot.credits);
  if (fine !== parsed.data.fine) {
    return NextResponse.json(
      { error: `Your credits changed, so the fine for this run is now ${fine}. Have a look and choose again.`, credits: pilot.credits },
      { status: 409 }
    );
  }

  const success = secureRandom() >= run.risk;
  const creditsGained = success ? run.pay : -fine;

  // Motivation regen is derived from (motivation, lastMotivationAt). The write
  // is a compare-and-swap on exactly that pair, so of N parallel runs computed
  // from the same snapshot only one applies; the rest must retry and pay again.
  const updated = await guardedPilotUpdate(
    prisma,
    auth.userId,
    {
      ...spend.guard,
      // a fine may never push the balance below zero
      ...(creditsGained < 0 ? { credits: { gte: -creditsGained } } : {}),
    },
    {
      ...spend.data,
      credits: { increment: creditsGained },
    }
  );

  if (!updated) {
    return NextResponse.json(
      { error: "Another action is still resolving. Try again." },
      { status: 409 }
    );
  }

  if (success) await recordContractProgress(pilot.id, "smuggle");

  return NextResponse.json({
    outcome: success ? `${run.name} delivered.` : `Station security caught you on the ${run.name.toLowerCase()}.`,
    success,
    creditsGained,
    credits: updated.credits,
    motivationLeft: updated.motivation,
  });
}
