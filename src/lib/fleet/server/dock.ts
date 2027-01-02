import { EconomyError, guardedPilotUpdate } from "@/lib/economy";
import { yardCommand, type Commander } from "@/lib/fleet/server/command";
import { findRequest, recordAlloy, rememberRequest } from "@/lib/fleet/server/store";
import { dockUpgradeFrom } from "@/lib/fleet/rules";

/** Buys the step after `level`, the level the player saw, so a double click cannot buy two. */
export async function upgradeDock(who: Commander, input: { level: number; requestKey: string }): Promise<void> {
  await yardCommand(who, async ({ tx, pilotId, userId }) => {
    if (await findRequest(tx, pilotId, "dock", input.requestKey)) return;
    const { dockLevel: level } = await tx.shipyard.findUniqueOrThrow({ where: { pilotId }, select: { dockLevel: true } });
    const step = dockUpgradeFrom(level);
    if (!step) throw new EconomyError("Your dock is already as large as it can be.", 409);
    if (input.level !== level) throw new EconomyError("Your dock has changed since you looked. Check the next step.", 409);

    const built = await tx.shipyard.updateMany({
      where: { pilotId, dockLevel: level, alloy: { gte: step.alloy } },
      data: { alloy: { decrement: step.alloy }, dockLevel: { increment: 1 } },
    });
    if (built.count !== 1) throw new EconomyError(`You need ${step.alloy} alloy to enlarge the dock.`);
    const refId = `dock:${level + 1}`;
    await recordAlloy(tx, { pilotId, kind: "spend", refId, delta: -step.alloy });
    await rememberRequest(tx, { pilotId, kind: "dock", requestKey: input.requestKey, refId });
    const paid = await guardedPilotUpdate(
      tx, userId, { credits: { gte: step.credits } }, { credits: { decrement: step.credits } },
    );
    if (!paid) throw new EconomyError(`You need ${step.credits.toLocaleString("en-US")} credits to enlarge the dock.`);
  });
}
