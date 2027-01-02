import { authOptions } from "@/auth";
import { OuterRingClient } from "@/components/game/outer-ring-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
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
      <PageFrame
        title="Outer Ring"
        description="Three computer pilots at your level or above. You choose who to fight."
        under={[{ label: "Station", href: "/station" }]}
        aside={<NearbyPlaces href="/station/outer-ring" />}
      >
        <OuterRingClient
          you={{ callsign: pilot.callsign, slug: pilot.characterSlug, worn: wornBy(pilot.inventory) }}
          initial={{ credits: pilot.credits, lifeForce: pilot.lifeForce, motivation: regenMotivation(pilot, new Date()).motivation, level: pilot.level }}
          hasGodCard={hasGodCard}
        />
      </PageFrame>
    </>
  );
}
