import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { OutpostClient } from "@/components/game/outpost-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function OutpostPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const now = new Date();

  return (
    <PrimarisPlace href="/primaris/outpost" session={session} pilot={pilot} title="Outpost" description="Collect free credits and XP every 24 hours.">
      <OutpostClient level={pilot.level} lastClaim={pilot.lastOutpostClaim?.getTime() ?? null} serverNow={now.getTime()} />
    </PrimarisPlace>
  );
}
