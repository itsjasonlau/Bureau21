import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { SyndicateClient } from "@/components/game/syndicate-client";
import { PageHeader } from "@/components/ui/page-header";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { OWN_SYNDICATE_INCLUDE, toOwnSyndicateView } from "@/lib/syndicate-server";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";

export default async function SyndicateRowPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  // Server-side twin of the Station page lock: a locked district is not reachable by URL.
  if (districtLockedMessage(STATION_DISTRICT.syndicateRow, pilot.createdAt, new Date())) redirect("/station");

  const fullPilot = await prisma.pilotState.findUnique({
    where: { id: pilot.id },
    include: {
      syndicateMember: {
        include: {
          syndicate: { include: OWN_SYNDICATE_INCLUDE },
        },
      },
    },
  });

  const syndicates = await prisma.syndicate.findMany({
    include: { members: true },
    orderBy: { members: { _count: "desc" } },
    take: 20,
  });

  const currentSyndicate = fullPilot?.syndicateMember?.syndicate ?? null;

  const serializedCurrent = currentSyndicate ? toOwnSyndicateView(currentSyndicate) : null;

  const serializedList = syndicates.map((s) => ({
    id: s.id,
    name: s.name,
    tag: s.tag,
    description: s.description,
    leaderId: s.leaderId,
    memberCount: s.members.length,
  }));

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title="Syndicate Row" description="Join a team of pilots, or start your own." trail={[{ label: "Bridge", href: "/lobby" }, { label: "Station", href: "/station" }]} />
          <SyndicateClient
            pilotId={pilot.id}
            initialCurrent={serializedCurrent}
            credits={pilot.credits}
            initialList={serializedList}
          />
        </div>
      </main>
    </>
  );
}
