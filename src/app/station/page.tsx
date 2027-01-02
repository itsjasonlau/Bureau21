import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { ArtHeader } from "@/components/ui/art-header";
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
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-6">
          <ArtHeader title="Station" description={`Shops, work and warships.${hasClosed ? " More places open as your account gets older." : ""}`} />
          <PlaceGroups groups={groups} />
        </div>
      </main>
    </>
  );
}
