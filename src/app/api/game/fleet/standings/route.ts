import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { commander, fleetErrorResponse } from "@/lib/fleet/server/http";
import { readStandings, standingsFor } from "@/lib/fleet/server/standings";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";

/** Worked out at most once a minute for everyone. Only the viewer's own place is added per request. */
const sharedStandings = unstable_cache(() => readStandings(new Date()), ["fleet-standings-v1"], { revalidate: 60 });

export async function GET(): Promise<Response> {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("fleet-standings", auth.userId);
  if (limited) return limited;
  try {
    const { pilotId } = await commander(auth);
    return NextResponse.json(standingsFor(await sharedStandings(), pilotId), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return fleetErrorResponse(error);
  }
}
