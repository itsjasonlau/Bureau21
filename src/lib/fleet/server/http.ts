import { NextResponse } from "next/server";
import { z } from "zod";
import { economyErrorResponse } from "@/lib/economy";
import type { Commander } from "@/lib/fleet/server/command";
import { isLockTimeout, isMissingTable, isRetryable } from "@/lib/fleet/server/db";
import { LIMITS } from "@/lib/fleet/server/limits";
import { openFleetState, readFleetState } from "@/lib/fleet/server/state";
import { SHIP_KEYS, type BattleReportView, type FleetCommandResponse } from "@/lib/fleet/types";
import { getOrCreatePilotState } from "@/lib/game-state";
import { isMissingSchema } from "@/lib/prisma-errors";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";

const STATE_READS_PER_MINUTE = 60;

const shipCount = z.number().int().min(0).max(LIMITS.MAX_SHIPS);


export const requestKeySchema = z.string().min(8).max(64);
export const shipsSchema = z.object({ clerk: shipCount, bailiff: shipCount, inspector: shipCount }).strict();
export const shipKeySchema = z.enum(SHIP_KEYS);
export const idSchema = z.string().min(1).max(64);

export function fleetErrorResponse(error: unknown): Response {
  if (isMissingSchema(error) || isMissingTable(error)) {
    return NextResponse.json({ error: "The shipyard is not open yet. Check back soon." }, { status: 503 });
  }
  if (isLockTimeout(error) || isRetryable(error)) {
    return NextResponse.json({ error: "Server busy. Try again." }, { status: 503 });
  }
  return economyErrorResponse(error);
}

async function commander(user: { userId: string; name: string | null }): Promise<Commander> {
  const pilot = await getOrCreatePilotState(user.userId, user.name);
  return { userId: user.userId, pilotId: pilot.id };
}

/** GET: settle what is due, then show the pilot's fleets. */
export async function fleetStateRoute(): Promise<Response> {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("fleet-state", auth.userId, STATE_READS_PER_MINUTE);
  if (limited) return limited;
  try {
    return NextResponse.json({ state: await openFleetState(await commander(auth)) });
  } catch (error) {
    return fleetErrorResponse(error);
  }
}

/** POST: check the body, run the command, answer with the new state. */
export function fleetCommandRoute<Schema extends z.ZodType>(
  scope: string,
  schema: Schema,
  command: (who: Commander, input: z.infer<Schema>) => Promise<BattleReportView | void>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const limited = throttleUser(`fleet-${scope}`, auth.userId);
    if (limited) return limited;

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    try {
      const who = await commander(auth);
      const battle = await command(who, parsed.data);
      const state = await readFleetState(who);
      const body: FleetCommandResponse = battle ? { state, battle } : { state };
      return NextResponse.json(body);
    } catch (error) {
      return fleetErrorResponse(error);
    }
  };
}
