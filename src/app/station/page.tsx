import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { StationView } from "@/components/ui/station-view";
import { PlaceGroups } from "@/components/ui/place-groups";
import { getOrCreatePilotState } from "@/lib/game-state";
import { STATION_PLACES, withLocks } from "@/lib/places";
import { getAccountAgeDays } from "@/lib/station-locks";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function StationPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const groups = withLocks(STATION_PLACES, getAccountAgeDays(pilot.createdAt, new Date()));
  const hasClosed = groups.some((group) => group.places.some((place) => place.closed));

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <PageFrame title="Station" description={`Shops, work and warships.${hasClosed ? " More places open as your account gets older." : ""}`}>
        <StationView />
        <PlaceGroups groups={groups} />
      </PageFrame>
    </>
  );
}
