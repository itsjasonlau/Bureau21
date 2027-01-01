import { prisma } from "@/lib/prisma";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { deliveredTo } from "@/lib/quickposts";
import type { ReportContentType, ReportReason } from "@/lib/report-options";

interface Player {
  id: string;
  name: string | null;
}

interface ReportedContent {
  author: Player;
  text: string;
}

const UNNAMED = "Unknown Pilot";
const playerSelect = { select: { id: true, name: true } } as const;

/** Load what is being reported. Null when it does not exist or the reporter was never shown it. */
async function loadContent(
  reporterId: string,
  contentType: ReportContentType,
  contentId: string
): Promise<ReportedContent | null> {
  switch (contentType) {
    case "chat": {
      const message = await prisma.chatMessage.findUnique({
        where: { id: contentId },
        select: { body: true, author: playerSelect },
      });
      return message && { author: message.author, text: message.body };
    }
    case "board": {
      const post = await prisma.boardPost.findUnique({
        where: { id: contentId },
        select: { title: true, body: true, author: playerSelect },
      });
      return post && { author: post.author, text: `${post.title}\n\n${post.body}` };
    }
    case "quickpost": {
      const post = await prisma.quickPost.findFirst({
        where: { AND: [{ id: contentId }, deliveredTo(reporterId)] },
        select: { body: true, from: playerSelect },
      });
      return post && { author: post.from, text: post.body };
    }
    case "profile": {
      const pilot = await prisma.pilotState.findUnique({
        where: { userId: contentId },
        select: { callsign: true, user: playerSelect },
      });
      return pilot && { author: pilot.user, text: `Callsign: ${pilot.callsign}` };
    }
    case "syndicate": {
      const syndicate = await prisma.syndicate.findUnique({
        where: { id: contentId },
        select: { name: true, tag: true, description: true, leaderId: true },
      });
      const leader =
        syndicate &&
        (await prisma.pilotState.findUnique({ where: { id: syndicate.leaderId }, select: { user: playerSelect } }));
      return leader && { author: leader.user, text: `[${syndicate.tag}] ${syndicate.name}\n\n${syndicate.description}` };
    }
  }
}

export interface ReportInput {
  contentType: ReportContentType;
  contentId: string;
  reason: ReportReason;
  note: string;
}

export type FileReportResult = "filed" | "not_found" | "self" | "duplicate";

/** File a report, copying the reported text from the database. */
export async function fileReport(reporter: Player, input: ReportInput): Promise<FileReportResult> {
  const content = await loadContent(reporter.id, input.contentType, input.contentId);
  if (!content) return "not_found";
  if (content.author.id === reporter.id) return "self";

  try {
    await prisma.playerReport.create({
      data: {
        reporterId: reporter.id,
        reporterName: reporter.name ?? UNNAMED,
        reportedUserId: content.author.id,
        reportedName: content.author.name ?? UNNAMED,
        contentType: input.contentType,
        contentId: input.contentId,
        reason: input.reason,
        note: input.note,
        snapshot: content.text,
        dedupeKey: `${reporter.id}:${input.contentType}:${input.contentId}`,
      },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return "duplicate";
    throw error;
  }
  return "filed";
}

const QUEUE_PAGE_SIZE = 30;

/**
 * Page position as "<time>_<id>". It names a place, not a row, because the
 * last report on a page is often closed before the next page is opened.
 */
function afterPosition(cursor: string | null) {
  const [time, id] = cursor?.split("_") ?? [];
  const createdAt = new Date(Number(time));
  if (!time || !id || Number.isNaN(createdAt.getTime())) return {};
  return { OR: [{ createdAt: { gt: createdAt } }, { createdAt, id: { gt: id } }] };
}

/** Open reports, oldest first, with each reported account's current state. */
export async function loadOpenReports(cursor: string | null) {
  const page = await prisma.playerReport.findMany({
    where: { status: "open", ...afterPosition(cursor) },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: QUEUE_PAGE_SIZE + 1,
  });
  const reports = page.slice(0, QUEUE_PAGE_SIZE);
  const last = reports.at(-1);

  const accounts = await prisma.user.findMany({
    where: { id: { in: [...new Set(reports.map((report) => report.reportedUserId))] } },
    select: { id: true, suspended: true },
  });
  const suspendedById = new Map(accounts.map((account) => [account.id, account.suspended]));

  return {
    reports: reports.map((report) => {
      const suspended = suspendedById.get(report.reportedUserId);
      const account = suspended === undefined ? "deleted" : suspended ? "suspended" : "active";
      return { ...report, account } as const;
    }),
    nextCursor: page.length > QUEUE_PAGE_SIZE && last ? `${last.createdAt.getTime()}_${last.id}` : null,
  };
}

export type CloseReportResult = "closed" | "not_found" | "already_closed";

/** Close an open report. Of two admins acting at once, only the first wins. */
export async function closeReport(
  reportId: string,
  status: "resolved" | "dismissed",
  adminId: string
): Promise<CloseReportResult> {
  const report = await prisma.playerReport.findUnique({ where: { id: reportId }, select: { contentType: true } });
  if (!report) return "not_found";

  const { count } = await prisma.playerReport.updateMany({
    where: { id: reportId, status: "open" },
    data: {
      status,
      resolvedById: adminId,
      resolvedAt: new Date(),
      // A message never changes, so one report each is enough. A profile can
      // earn a new report later, so closing this one frees its key.
      ...(report.contentType === "profile" ? { dedupeKey: null } : {}),
    },
  });
  return count === 1 ? "closed" : "already_closed";
}
