import { closeReport } from "@/lib/player-reports";
import { throttleUser } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

const reviewSchema = z.object({ status: z.enum(["resolved", "dismissed"]) });

interface RouteContext {
  params: Promise<{ reportId: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("admin-reports", auth.userId, 120);
  if (limited) return limited;

  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid review." }, { status: 400 });

  const { reportId } = await context.params;
  try {
    const result = await closeReport(reportId, parsed.data.status, auth.userId);
    if (result === "not_found") return NextResponse.json({ error: "Report not found." }, { status: 404 });
    if (result === "already_closed") {
      return NextResponse.json({ error: "Another admin has already closed this report." }, { status: 409 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin] could not update report", { reportId, error });
    return NextResponse.json({ error: "The report was not updated. Try again." }, { status: 500 });
  }
}
