import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { ExplorationClient } from "@/components/game/exploration-client";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function ExplorationBayPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await loadPilotForPlay(session.user.id, session.user.name);
  const now = new Date();

  return (
    <PrimarisPlace href="/primaris/exploration-bay" session={session} pilot={pilot} title="Exploration Bay" description="Send your ship out and see what it finds." isWide>
      <ExplorationClient motivation={{ value: pilot.motivation, at: pilot.lastMotivationAt.getTime() }} fuel={{ value: pilot.fuel, at: now.getTime() }} serverNow={now.getTime()} />
    </PrimarisPlace>
  );
}
