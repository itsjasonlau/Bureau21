import type { Mission } from "@prisma/client";
import Link from "next/link";
import { Meter } from "@/components/game/house/meter";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";

type Job = Pick<Mission, "id" | "title" | "description" | "currentCount" | "targetCount" | "completed" | "rewardXp" | "rewardCredits">;

/** The three jobs every pilot can finish once. They pay out by themselves. */
export function OneTimeJobs({ jobs }: { jobs: readonly Job[] }) {
  return (
    <Panel padding="lg">
      <SectionHeader
        title="One-time jobs"
        description="Each pays once, when you finish it."
        className="mb-4"
        action={<Link href="/lobby#console" className={actionButtonClass({ size: "sm" })}>Work on them</Link>}
      />
      <ul className="space-y-5">
        {jobs.map((job) => (
          <li key={job.id}>
            <Meter label={job.title} value={job.currentCount} max={job.targetCount} tone={job.completed ? "success" : "accent"} />
            <p className="mt-1.5 text-[14px] text-ink-muted">
              {job.description}.{" "}
              {job.completed ? (
                <span className="font-semibold text-success">Paid</span>
              ) : (
                <>Pays {job.rewardCredits} credits and {job.rewardXp} XP.</>
              )}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
