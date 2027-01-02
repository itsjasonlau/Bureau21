import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { StudyHallClient } from "@/components/game/study-hall-client";
import { COURSES, STUDY_COST } from "@/lib/courses";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function StudyHallPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const now = new Date();
  const studies = await prisma.studyProgress.findMany({ where: { pilotId: pilot.id }, select: { course: true, points: true } });

  return (
    <PrimarisPlace
      href="/primaris/university/study-hall"
      session={session}
      pilot={pilot}
      title="Study Hall"
      description="Spend motivation on lessons. Points last for good."
      under={[{ label: "University", href: "/primaris/university" }]}
    >
      <StudyHallClient
        courses={COURSES}
        progress={studies}
        motivation={{ value: pilot.motivation, at: pilot.lastMotivationAt.getTime() }}
        studyCost={STUDY_COST}
        serverNow={now.getTime()}
      />
    </PrimarisPlace>
  );
}
