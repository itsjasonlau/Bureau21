import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { RefineryClient } from "@/components/game/refinery-client";
import { CREDITS_PER_ORE } from "@/lib/balance";
import { getCoursePoints } from "@/lib/course-progress";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function RefineryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const smelting = await getCoursePoints(pilot.id, "smelting");

  return (
    <PrimarisPlace href="/primaris/refinery" session={session} pilot={pilot} title="Refinery" description={`Sell your ore for ${CREDITS_PER_ORE} credits each. The Ore Smelting class raises the price.`}>
      <RefineryClient credits={pilot.credits} ore={pilot.ore} smelting={smelting} />
    </PrimarisPlace>
  );
}
