import { authOptions } from "@/auth";
import { ReportQueue } from "@/components/admin/report-queue";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { loadOpenReports } from "@/lib/player-reports";
import { isMissingSchema } from "@/lib/prisma-errors";
import {
  CONTENT_TYPE_LABELS,
  REASON_LABELS,
  type ReportContentType,
  type ReportReason,
} from "@/lib/report-options";
import { requireAdmin } from "@/lib/require-user";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

interface Props {
  searchParams: Promise<{ cursor?: string | string[] }>;
}

/** Null when docs/sql/add-player-reports.sql has not been run on this database. */
async function loadQueue(cursor: string | null) {
  try {
    return await loadOpenReports(cursor);
  } catch (error) {
    if (!isMissingSchema(error)) throw error;
    console.error("[admin] PlayerReport table is missing", error);
    return null;
  }
}

export default async function AdminReportsPage({ searchParams }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const auth = await requireAdmin();
  if (!auth.ok) redirect("/lobby");

  const { cursor } = await searchParams;
  const queue = await loadQueue(typeof cursor === "string" && cursor ? cursor : null);

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-4">
          <Link href="/admin" className="inline-flex min-h-[44px] items-center text-[12px] text-ink-muted hover:text-accent">
            ← Admin
          </Link>
          <h1 className="font-display text-2xl uppercase text-ink sm:text-3xl">Player reports</h1>

          {queue ? (
            <>
              <ReportQueue
                key={typeof cursor === "string" ? cursor : "first"}
                reports={queue.reports.map((report) => ({
                  id: report.id,
                  reporterName: report.reporterName,
                  reportedUserId: report.reportedUserId,
                  reportedName: report.reportedName,
                  account: report.account,
                  contentLabel: CONTENT_TYPE_LABELS[report.contentType as ReportContentType] ?? report.contentType,
                  reasonLabel: REASON_LABELS[report.reason as ReportReason] ?? report.reason,
                  note: report.note,
                  snapshot: report.snapshot,
                  createdAt: report.createdAt.toISOString(),
                }))}
              />
              <nav aria-label="Report pages" className="flex flex-wrap gap-2">
                {cursor ? (
                  <Link href="/admin/reports" className={actionButtonClass({ size: "sm" })}>
                    Oldest reports
                  </Link>
                ) : null}
                {queue.nextCursor ? (
                  <Link href={`/admin/reports?cursor=${queue.nextCursor}`} className={actionButtonClass({ size: "sm" })}>
                    Next page
                  </Link>
                ) : null}
              </nav>
            </>
          ) : (
            <Panel variant="warning">
              <p className="text-sm text-ink">
                Reporting is not set up on this database. Run docs/sql/add-player-reports.sql. Until then, players who
                try to report see an error and nothing is saved.
              </p>
            </Panel>
          )}
        </div>
      </main>
    </>
  );
}
