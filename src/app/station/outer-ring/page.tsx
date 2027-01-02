import { authOptions } from "@/auth";
import { OuterRingClient } from "@/components/game/outer-ring-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { pilotHasGodCard } from "@/lib/item-data";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { regenMotivation } from "@/lib/vitals";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function OuterRingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await loadPilotForPlay(session.user.id, session.user.name, { inventory: true });
  // Server-side twin of the Station page lock: a locked district is not reachable by URL.
  if (districtLockedMessage(STATION_DISTRICT.outerRing, pilot.createdAt, new Date())) redirect("/station");
  const hasGodCard = await pilotHasGodCard(session.user.id);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader
            title="Outer Ring"
            description="Three computer pilots at your level or above. You choose who to fight."
            trail={[{ label: "Bridge", href: "/lobby" }, { label: "Station", href: "/station" }]}
          />
          <OuterRingClient
            you={{ callsign: pilot.callsign, slug: pilot.characterSlug, worn: wornBy(pilot.inventory) }}
            initial={{ credits: pilot.credits, lifeForce: pilot.lifeForce, motivation: regenMotivation(pilot, new Date()).motivation, level: pilot.level }}
            hasGodCard={hasGodCard}
          />
        </div>
      </main>
    </>
  );
}
