import { authOptions } from "@/auth";
import { SimulatorClient } from "@/components/game/simulator-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { GAME_CONSTANTS } from "@/lib/constants";
import { getOrCreatePilotState } from "@/lib/game-state";
import { simulatorPay, simulatorTrainsToday } from "@/lib/simulator-fight";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function SimulatorPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });
  const maxTrains = GAME_CONSTANTS.BATTLE_VILLAGE_TRAINS_PER_DAY;
  const pay = simulatorPay(pilot.level, true);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader
            title="Simulator"
            description="Fight a weaker copy of yourself. You cannot get hurt here."
            trail={[{ label: "Bridge", href: "/lobby" }, { label: "Battle", href: "/battle" }]}
          />
          <SimulatorClient
            you={{ callsign: pilot.callsign, slug: pilot.characterSlug, worn: wornBy(pilot.inventory) }}
            initial={{
              trainsRemaining: Math.max(0, maxTrains - simulatorTrainsToday(pilot, new Date())),
              maxTrains,
              creditReward: pay.credits,
              xpReward: pay.xp,
              level: pilot.level,
            }}
          />
        </div>
      </main>
    </>
  );
}
