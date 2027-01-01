import { fileReport } from "@/lib/player-reports";
import { isMissingSchema } from "@/lib/prisma-errors";
import { durableRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { REPORT_CONTENT_TYPES, REPORT_NOTE_MAX, REPORT_REASONS } from "@/lib/report-options";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

const HOUR_MS = 60 * 60_000;
const REPORTS_PER_HOUR = 10;
const REPORTS_PER_DAY = 30;

// Unknown keys are stripped: who is reported and what they wrote are looked up
// on the server, never taken from the request.
const reportSchema = z.object({
  contentType: z.enum(REPORT_CONTENT_TYPES),
  contentId: z.string().min(1).max(64),
  reason: z.enum(REPORT_REASONS),
  note: z.string().trim().max(REPORT_NOTE_MAX).default(""),
});

const FAILURES = {
  not_found: { status: 404, error: "That could not be found. It may have been removed." },
  self: { status: 400, error: "You cannot report yourself." },
  duplicate: { status: 409, error: "You have already reported this. Our admins will look at it." },
} as const;

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = reportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid report." }, { status: 400 });

  const hourly = await durableRateLimit(`report:${auth.userId}`, REPORTS_PER_HOUR, HOUR_MS);
  const limit = hourly.limited
    ? hourly
    : await durableRateLimit(`report:day:${auth.userId}`, REPORTS_PER_DAY, 24 * HOUR_MS);
  if (limit.limited) {
    return tooManyRequests(
      "You have sent a lot of reports. Try again later. You can still block this pilot now.",
      limit.retryAfterMs
    );
  }

  try {
    const result = await fileReport({ id: auth.userId, name: auth.name }, parsed.data);
    if (result !== "filed") {
      const { status, error } = FAILURES[result];
      return NextResponse.json({ error }, { status });
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("[report] could not save report", { userId: auth.userId, error });
    if (isMissingSchema(error)) {
      return NextResponse.json(
        { error: "Reporting is not available right now, so your report has not been saved. You can still block this pilot." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Your report has not been saved. Try again." }, { status: 500 });
  }
}
