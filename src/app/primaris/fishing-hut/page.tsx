import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { catchOdds } from "@/components/game/errand/odds";
import { FishingHutClient } from "@/components/game/fishing-hut-client";
import { getCoursePoints } from "@/lib/course-progress";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function FishingHutPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const odds = catchOdds(await getCoursePoints(pilot.id, "void_fishing"));
  const now = new Date();

  return (
    <PrimarisPlace href="/primaris/fishing-hut" session={session} pilot={pilot} title="Fishing Hut" description="Fish in space and get paid for what you catch." isWide>
      <FishingHutClient motivation={{ value: pilot.motivation, at: pilot.lastMotivationAt.getTime() }} fish={pilot.fish} odds={odds} serverNow={now.getTime()} />
    </PrimarisPlace>
  );
}
