import { getDailyContracts } from "@/lib/daily-contracts-store";
import { getOrCreateMissions } from "@/lib/game-state";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

/** Loaded on every visit to the Bridge, after each claim and by Sync. */
const LOADS_PER_MINUTE = 120;

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("state", auth.userId, LOADS_PER_MINUTE);
  if (limited) return limited;

  // One pilot read (with inventory joined) that also persists passive
  // regeneration, so the console shows current vitals. syncVitals keeps the
  // inventory on the returned row, so no re-fetch is needed afterwards.
  const state = await loadPilotForPlay(auth.userId, auth.name, {
    inventory: { orderBy: { createdAt: "desc" } },
  });
  // Canonical one-time missions (one per title, daily rows excluded); the
  // console reads `missions` only. Today's contracts come separately.
  const missions = await getOrCreateMissions(state.id);
  const dailyContracts = await getDailyContracts(state.id);

  return NextResponse.json({ state, missions, dailyContracts });
}
