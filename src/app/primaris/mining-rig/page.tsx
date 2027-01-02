import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { MiningRigClient } from "@/components/game/mining-rig-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function MiningRigPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const now = new Date();

  return (
    <PrimarisPlace href="/primaris/mining-rig" session={session} pilot={pilot} title="Mining Rig" description="Dig ore out of asteroids and get paid for the work." isWide>
      <MiningRigClient motivation={{ value: pilot.motivation, at: pilot.lastMotivationAt.getTime() }} ore={pilot.ore} serverNow={now.getTime()} />
    </PrimarisPlace>
  );
}
