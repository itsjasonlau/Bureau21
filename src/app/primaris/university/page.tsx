import { authOptions } from "@/auth";
import { CLASS_GIVES, bonusText } from "@/components/game/errand/classes";
import { count } from "@/components/game/errand/post";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { actionButtonClass } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { COURSES } from "@/lib/courses";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

const CLOSED_BUILDINGS = ["Admissions Office", "Registrar", "Dorms", "Orbital Library"];

export default async function UniversityCampusPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const studies = await prisma.studyProgress.findMany({ where: { pilotId: pilot.id }, select: { course: true, points: true } });
  const classes = COURSES.filter(({ active }) => active).map((course) => ({
    ...course,
    points: studies.find((study) => study.course === course.slug)?.points ?? 0,
  }));

  return (
    <PrimarisPlace href="/primaris/university" session={session} pilot={pilot} title="University" description="Take classes that make you better at other jobs on the station.">
      <Paper subject="Student record">
        <h2 className="text-[20px] font-semibold leading-snug [overflow-wrap:anywhere]">{pilot.callsign}</h2>
        <p className="mt-1 max-w-[56ch] text-[14px]">Every point makes the bonus a little bigger.</p>
        <ul className="mt-4 divide-y divide-[rgb(var(--t-paper-edge))] border-y border-[rgb(var(--t-paper-edge))]">
          {classes.map(({ slug, name, description, points, maxPoints }) => (
            <li key={slug} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <h3 className="text-[16px] font-semibold">{name}</h3>
                <p className="text-[14px] text-[rgb(var(--t-paper-faint))]">{CLASS_GIVES[slug] ?? description}</p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-[20px] font-semibold">{bonusText(slug, points)}</p>
                <p className="text-[14px] text-[rgb(var(--t-paper-faint))]">{count(points)} of {count(maxPoints)}</p>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/primaris/university/study-hall" className={actionButtonClass({ variant: "primary", className: "mt-4 w-full sm:w-auto" })}>Study in the Study Hall</Link>
      </Paper>
      <p className="text-[14px] text-ink-muted">
        <span className="font-semibold text-ink">Not open yet:</span> {CLOSED_BUILDINGS.join(", ")}.
      </p>
    </PrimarisPlace>
  );
}
