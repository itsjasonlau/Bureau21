import { authOptions } from "@/auth";
import { Bridge } from "@/components/game/bridge/bridge";
import { GardenCard } from "@/components/game/bridge/garden-card";
import { PilotCard } from "@/components/game/bridge/pilot-card";
import { Places } from "@/components/game/bridge/places";
import { StationClock } from "@/components/game/bridge/station-clock";
import { TownHall } from "@/components/game/bridge/town-hall";
import { Leaderboard } from "@/components/game/leaderboard";
import { TopBar } from "@/components/layout/top-bar";
import { loadBridgeFleet } from "@/lib/bridge/load-fleet";
import type { PilotRow } from "@/lib/bridge/pilot-facts";
import { getBlockedUserIds, visibleAuthors } from "@/lib/comms-block";
import type { DailyContractView } from "@/lib/daily-contracts";
import { getDailyContracts } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { lobbyLink } from "@/lib/navigation";
import { prisma } from "@/lib/prisma";
import { getAccountAgeDays } from "@/lib/station-locks";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

const CHAT_LINES = 3;

async function recentChat(userId: string) {
  const blocked = await getBlockedUserIds(userId);
  const newestFirst = await prisma.chatMessage.findMany({
    where: visibleAuthors(blocked),
    orderBy: { createdAt: "desc" },
    take: CHAT_LINES,
    select: { id: true, body: true, author: { select: { id: true, name: true, pilotState: { select: { characterSlug: true } } } } },
  });
  return [...newestFirst].reverse();
}

async function activityCounts(pilotId: string) {
  const [gymLogCount, completedMissionCount, battleLogCount] = await Promise.all([
    prisma.gymLog.count({ where: { pilotId } }),
    prisma.mission.count({ where: { pilotId, completed: true } }),
    prisma.battleLog.count({ where: { pilotId } }),
  ]);
  return { gymLogCount, completedMissionCount, battleLogCount };
}

/** The console asks for the contracts again, so a failure here must not take the page down. */
async function todaysContracts(pilotId: string, now: Date): Promise<DailyContractView[]> {
  try {
    return await getDailyContracts(pilotId, now);
  } catch (error) {
    console.error("[bridge] contracts not loaded", { pilotId, error });
    return [];
  }
}

/** Only these fields reach the browser. */
function toPilotRow(pilot: PilotRow): PilotRow {
  const { level, unspentPoints, fuel, hull, lifeForce, motivation, ore, credits } = pilot;
  const { endurance, gymStreak, gymEnergy, lastGymEnergyAt } = pilot;
  const { lastFuelRegen, lastMotivationAt, lastOutpostClaim, lastGymAt, lastSimTrainAt } = pilot;
  return {
    level, unspentPoints, fuel, hull, lifeForce, motivation, ore, credits, endurance, gymStreak, gymEnergy, lastGymEnergyAt,
    lastFuelRegen, lastMotivationAt, lastOutpostClaim, lastGymAt, lastSimTrainAt,
  };
}

export default async function BridgePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const userId = session.user.id;
  const pilot = await getOrCreatePilotState(userId, session.user.name, { inventory: true });
  if (pilot.appearanceNeedsSetup) redirect("/onboarding/appearance");

  const now = new Date();
  const [chat, counts, contracts, fleet] = await Promise.all([
    recentChat(userId),
    activityCounts(pilot.id),
    todaysContracts(pilot.id, now),
    loadBridgeFleet({ userId, pilotId: pilot.id }, now),
  ]);

  const pilotCard = <PilotCard callsign={pilot.callsign} characterSlug={pilot.characterSlug} level={pilot.level} worn={wornBy(pilot.inventory)} />;

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-7xl">
          <Bridge
            pilot={toPilotRow(pilot)}
            counts={counts}
            contracts={contracts}
            fleet={fleet}
            startMs={now.getTime()}
            header={
              <>
                <div className="flex items-baseline justify-between gap-4">
                  <h1 className="font-display pt-1 text-2xl uppercase tracking-[0.04em] text-ink sm:text-3xl">{lobbyLink.label}</h1>
                  <StationClock />
                </div>
                <div className="lg:hidden">{pilotCard}</div>
              </>
            }
            rail={
              <>
                <div className="max-lg:hidden">{pilotCard}</div>
                <GardenCard />
                <Places accountAgeDays={getAccountAgeDays(pilot.createdAt, now)} isAdmin={session.user.role === "admin"} />
                <TownHall lines={chat} />
                <Leaderboard compact />
              </>
            }
          />
        </div>
      </main>
    </>
  );
}
