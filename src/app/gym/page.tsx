import { authOptions } from "@/auth";
import { GymConsole } from "@/components/game/gym-console";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { getOrCreatePilotState } from "@/lib/game-state";
import { computeGymEnergy } from "@/lib/constants";
import { guardedPilotUpdate } from "@/lib/economy";
import { hoursUntilGymReset, resolveGymEnergy } from "@/lib/gym";
import { prisma } from "@/lib/prisma";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function GymPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });

  // Gym energy refills at midnight HKT.
  const now = new Date();
  const { energy: currentEnergy, didReset } = resolveGymEnergy(pilot, now);

  if (didReset) {
    // Compare-and-swap on the snapshot, so a refill never overwrites energy a
    // concurrent training session already spent.
    await guardedPilotUpdate(
      prisma,
      session.user.id,
      { gymEnergy: pilot.gymEnergy, lastGymEnergyAt: pilot.lastGymEnergyAt },
      { gymEnergy: currentEnergy, lastGymEnergyAt: now }
    );
  }

  // Fetch last 30 days of gym logs
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const gymLogs = await prisma.gymLog.findMany({
    where: { pilotId: pilot.id, createdAt: { gte: thirtyDaysAgo } },
    orderBy: { createdAt: "desc" },
    select: { training: true, gain: true, energyCost: true, createdAt: true },
  });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-4">
          <PageHeader title="Gym" description="Spend energy to make your pilot stronger." trail={[{ label: "Bridge", href: "/lobby" }]} />
          <GymConsole
            serverNow={now.getTime()}
            pilot={{ slug: pilot.characterSlug, worn: wornBy(pilot.inventory) }}
            initial={{
              gymEnergy: currentEnergy,
              energyBreakdown: computeGymEnergy(pilot.endurance, pilot.gymStreak),
              hoursUntilReset: hoursUntilGymReset(now),
              gymStreak: pilot.gymStreak,
              lastGymAt: pilot.lastGymAt?.toISOString() ?? null,
              strength: pilot.strength,
              speed: pilot.speed,
              endurance: pilot.endurance,
              panic: pilot.panic,
              gymLogs: gymLogs.map((log) => ({ ...log, createdAt: log.createdAt.toISOString() })),
            }}
          />
        </div>
      </main>
    </>
  );
}
