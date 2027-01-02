import { authOptions } from "@/auth";
import { WatchlistClient } from "@/components/game/watchlist-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function WatchlistPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const entries = await prisma.watchlist.findMany({
    where: { pilotId: pilot.id },
    include: {
      targetPilot: {
        select: {
          id: true,
          userId: true,
          callsign: true,
          level: true,
          characterSlug: true,
          gender: true,
          currentSector: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <PageFrame
        title="Watchlist"
        description="Pilots you want to keep an eye on."
        under={[{ label: "Battle", href: "/battle" }]}
        aside={<NearbyPlaces href="/battle/watchlist" />}
      >
        <WatchlistClient
          initialEntries={entries.map((e) => ({
            id: e.id,
            blockComms: e.blockComms,
            notes: e.notes,
            targetPilot: e.targetPilot,
          }))}
        />
      </PageFrame>
    </>
  );
}
