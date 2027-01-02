import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PlaceGroups } from "@/components/ui/place-groups";
import { getOrCreatePilotState } from "@/lib/game-state";
import { PRIMARIS_PLACES } from "@/lib/places";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function PrimarisPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-6">
          <PageHeader title="Primaris" description="The city. Quick jobs, small shops and people to meet." trail={[{ label: "Bridge", href: "/lobby" }]} />
          <PlaceGroups groups={PRIMARIS_PLACES} />
        </div>
      </main>
    </>
  );
}
