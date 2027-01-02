import { authOptions } from "@/auth";
import { FabricationClient } from "@/components/game/fabrication-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { getOrCreatePilotState } from "@/lib/game-state";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function FabricationPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  // Server-side twin of the Station page lock: a locked district is not reachable by URL.
  if (districtLockedMessage(STATION_DISTRICT.fabrication, pilot.createdAt, new Date())) redirect("/station");

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <PageFrame
        title="Fabrication"
        description="Drill for ore, then turn it into gear you choose."
        under={[{ label: "Station", href: "/station" }]}
      >
        <FabricationClient />
      </PageFrame>
    </>
  );
}
