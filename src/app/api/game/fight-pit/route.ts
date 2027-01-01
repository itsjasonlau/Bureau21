import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { economyErrorResponse } from "@/lib/economy";
import { pickPitOpponentLevel, pitOpponent, pitPurse } from "@/lib/fight-pit";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { resolveNpcFight } from "@/lib/npc-fight";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { secureRandom } from "@/lib/secure-random";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("fight-pit", auth.userId);
  if (limited) return limited;

  // Regenerated Life Force is persisted first, so the fight uses current LF.
  const pilot = await loadPilotForPlay(auth.userId, auth.name, { inventory: true });
  // An opponent within two levels of the pilot, fought with the PvP engine.
  const opponentLevel = pickPitOpponentLevel(pilot.level, secureRandom);

  try {
    const result = await resolveNpcFight(pilot, auth.userId, pitOpponent(opponentLevel), {
      purse: pitPurse(opponentLevel),
      winXp: opponentLevel * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL,
      lossXp: opponentLevel * FIGHT_PIT_BALANCE.LOSS_XP_PER_LEVEL,
    });
    if (result.won) await recordContractProgress(pilot.id, "pit_win");
    return NextResponse.json(result);
  } catch (error) {
    return economyErrorResponse(error);
  }
}
