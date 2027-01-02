import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { SmugglerClient } from "@/components/game/smuggler-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function SmugglersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const now = new Date();

  return (
    <PrimarisPlace href="/primaris/smugglers-den" session={session} pilot={pilot} title="Smuggler's Den" description="Get paid to carry secret loads." isWide>
      <SmugglerClient motivation={{ value: pilot.motivation, at: pilot.lastMotivationAt.getTime() }} credits={pilot.credits} serverNow={now.getTime()} />
    </PrimarisPlace>
  );
}
