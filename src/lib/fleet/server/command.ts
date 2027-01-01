import type { Holding } from "@prisma/client";
import { EconomyError, type Db } from "@/lib/economy";
import { ensureYard, fleetTx, lockHolding, lockYards } from "@/lib/fleet/server/db";
import { holdingSpec } from "@/lib/fleet/server/holdings";
import { LIMITS } from "@/lib/fleet/server/limits";
import { hasUnsettled, settleForCommand, settleYard } from "@/lib/fleet/server/settle";

export interface Commander {
  userId: string;
  pilotId: string;
}

export interface CommandContext extends Commander {
  tx: Db;
  /** Read after the locks, so every earlier change is already settled. */
  now: Date;
}

class UnsettledError extends Error {}

async function run<T>(
  who: Commander,
  holdingKey: string | null,
  act: (context: CommandContext, holding: Holding | null) => Promise<T>,
): Promise<T> {
  await ensureYard(who.pilotId);
  for (let attempt = 0; attempt < LIMITS.COMMAND_ATTEMPTS; attempt += 1) {
    const aside = await settleForCommand(who.pilotId, holdingKey);
    try {
      return await fleetTx(async (tx) => {
        const holding = holdingKey ? await lockHolding(tx, holdingKey) : null;
        await lockYards(tx, [who.pilotId]);
        const now = new Date();
        if (await hasUnsettled(tx, { pilotId: who.pilotId, target: holdingKey, aside, now })) throw new UnsettledError();
        await settleYard(tx, who.pilotId, now);
        return act({ ...who, tx, now }, holding);
      });
    } catch (error) {
      if (!(error instanceof UnsettledError)) throw error;
    }
  }
  throw new EconomyError("Earlier battles are still being settled. Try again in a moment.", 503);
}

/** Settle, lock the pilot's yard, then act. Nothing overdue is left when `act` runs. */
export function yardCommand<T>(who: Commander, act: (context: CommandContext) => Promise<T>): Promise<T> {
  return run(who, null, act);
}

/** Same, with the holding locked first. The key must come from a stored row or be checked. */
export function storedHoldingCommand<T>(
  who: Commander,
  key: string,
  act: (context: CommandContext, holding: Holding) => Promise<T>,
): Promise<T> {
  return run(who, key, (context, holding) => act(context, holding!));
}

/** Same, for a key the player sent. */
export async function holdingCommand<T>(
  who: Commander,
  holdingKey: string,
  act: (context: CommandContext, holding: Holding) => Promise<T>,
): Promise<T> {
  return storedHoldingCommand(who, holdingSpec(holdingKey).key, act);
}
