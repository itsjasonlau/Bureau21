import { guardedPilotUpdate, settleLevelProgression } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { replayOf } from "@/lib/fight/replay";
import { GAME_CONSTANTS, xpForLevel } from "@/lib/constants";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { secureRandom } from "@/lib/secure-random";
import { fightHologram, simulatorPay, simulatorTrainsToday } from "@/lib/simulator-fight";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  type: z.enum(["credits", "xp"]),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const trainsToday = simulatorTrainsToday(pilot, new Date());
  const remaining = Math.max(0, GAME_CONSTANTS.BATTLE_VILLAGE_TRAINS_PER_DAY - trainsToday);

  return NextResponse.json({
    trainsToday,
    trainsRemaining: remaining,
    maxTrains: GAME_CONSTANTS.BATTLE_VILLAGE_TRAINS_PER_DAY,
    creditReward: simulatorPay(pilot.level, true).credits,
    xpReward: simulatorPay(pilot.level, true).xp,
    level: pilot.level,
    xp: pilot.xp,
    credits: pilot.credits,
  });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("simulator", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const pilot = await getOrCreatePilotState(auth.userId, auth.name, { inventory: true });
  const trainsToday = simulatorTrainsToday(pilot, new Date());

  if (trainsToday >= GAME_CONSTANTS.BATTLE_VILLAGE_TRAINS_PER_DAY) {
    return NextResponse.json({ error: "No training sessions remaining today." }, { status: 429 });
  }

  const type = parsed.data.type;
  const newTrainCount = trainsToday + 1;
  // Practice: the fight is real, the wounds are not. Life Force is never touched.
  const outcome = fightHologram(pilot, secureRandom);
  const isWon = outcome.winner === "attacker";
  const pay = simulatorPay(pilot.level, isWon);
  const creditsGain = type === "credits" ? pay.credits : 0;
  const xpGain = type === "xp" ? pay.xp : 0;

  // Apply results. The daily counter is claimed with a compare-and-swap on
  // (simTrainsToday, lastSimTrainAt): of N parallel sessions computed from the
  // same snapshot exactly one is counted and rewarded. Rewards are relative.
  const now = new Date();
  const claimed = await guardedPilotUpdate(
    prisma,
    auth.userId,
    {
      simTrainsToday: pilot.simTrainsToday,
      lastSimTrainAt: pilot.lastSimTrainAt,
    },
    {
      credits: { increment: creditsGain },
      xp: { increment: xpGain },
      simTrainsToday: newTrainCount,
      lastSimTrainAt: now,
      lastActionAt: now,
    }
  );

  if (!claimed) {
    return NextResponse.json(
      { error: "Another training session is still resolving. Try again." },
      { status: 409 }
    );
  }

  const settled = type === "xp" ? await settleLevelProgression(prisma, auth.userId) : null;
  const progressed = { level: settled?.level ?? claimed.level, xp: settled?.xp ?? claimed.xp };

  const remaining = Math.max(0, GAME_CONSTANTS.BATTLE_VILLAGE_TRAINS_PER_DAY - newTrainCount);

  return NextResponse.json({
    isWon,
    replay: replayOf(outcome),
    type,
    creditsGain,
    xpGain,
    trainsRemaining: remaining,
    level: progressed.level,
    xp: progressed.xp,
    xpNeeded: xpForLevel(progressed.level),
    credits: claimed.credits,
  });
}
