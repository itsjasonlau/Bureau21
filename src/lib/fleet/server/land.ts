import type { Holding } from "@prisma/client";
import { EconomyError, type Db } from "@/lib/economy";
import { LAND } from "@/lib/fleet/config";
import { holdingCommand, storedHoldingCommand, type Commander } from "@/lib/fleet/server/command";
import { RaceLostError } from "@/lib/fleet/server/db";
import { holdingSpec } from "@/lib/fleet/server/holdings";
import { turnAround, turnHome } from "@/lib/fleet/server/moves";
import { grantRewards } from "@/lib/fleet/server/store";
import { loadPerks } from "@/lib/fleet/server/yard";
import { activeDefenceHour, mineOreReady } from "@/lib/fleet/rules";
import { prisma } from "@/lib/prisma";

function assertOwner(holding: Holding, pilotId: string): void {
  if (holding.ownerId !== pilotId) throw new EconomyError("You do not hold this place.", 403);
}

async function assertNoSiege(tx: Db, holdingKey: string): Promise<void> {
  const siege = await tx.fleet.findFirst({ where: { holdingKey, status: "sieging" }, select: { id: true } });
  if (siege) throw new EconomyError("This place is under siege. Nobody can leave until the battle.", 409);
}

/** Turn back a travelling fleet, withdraw a garrison, or end a siege that was passed over. */
export async function recall(who: Commander, input: { fleetId: string }): Promise<void> {
  const own = { id: input.fleetId, pilotId: who.pilotId };
  const gone = () => new EconomyError("You have no such fleet.", 404);
  const found = await prisma.fleet.findFirst({ where: own, select: { holdingKey: true } });
  if (!found) throw gone();

  await storedHoldingCommand(who, found.holdingKey, async ({ tx, now, pilotId }, holding) => {
    const fleet = await tx.fleet.findFirst({ where: own });
    if (!fleet) throw gone();
    if (fleet.status === "travelling") return turnAround(tx, fleet, now);
    if (fleet.status === "returning") throw new EconomyError("That fleet is already on its way home.", 409);
    if (fleet.status === "sieging" && fleet.passedOver === 0) {
      throw new EconomyError("A fleet cannot leave once its siege has begun, unless another fleet fights first.", 409);
    }
    if (fleet.status === "garrison") await assertNoSiege(tx, holding.key);
    return turnHome(tx, fleet, now, (await loadPerks(tx, pilotId)).travelMs);
  });
}

/** Takes effect after the notice period. Choosing the current hour cancels a change that is waiting. */
export function setDefenceHour(who: Commander, input: { holdingKey: string; hour: number }): Promise<void> {
  return holdingCommand(who, input.holdingKey, async ({ tx, now, pilotId }, holding) => {
    assertOwner(holding, pilotId);
    const active = activeDefenceHour(holding, now);
    const isWaiting = holding.pendingDefenceHourAt !== null && holding.pendingDefenceHourAt > now;
    if (isWaiting && holding.pendingDefenceHour === input.hour) return;
    const isChange = input.hour !== active;
    await tx.holding.update({
      where: { key: holding.key },
      data: {
        defenceHour: active,
        pendingDefenceHour: isChange ? input.hour : null,
        pendingDefenceHourAt: isChange ? new Date(now.getTime() + LAND.DEFENCE_HOUR_CHANGE_MS) : null,
      },
    });
  });
}

export function claimOre(who: Commander, input: { holdingKey: string }): Promise<void> {
  return holdingCommand(who, input.holdingKey, async ({ tx, now, pilotId }, holding) => {
    assertOwner(holding, pilotId);
    if (holdingSpec(holding.key).kind !== "mine") throw new EconomyError("Only mines have ore to collect.");
    const markedAt = holding.oreClaimedAt ?? holding.capturedAt ?? now;
    const ready = mineOreReady(markedAt, now);
    if (ready.ore < 1) throw new EconomyError("No ore is ready yet. Come back later.");
    const claimed = await tx.holding.updateMany({
      where: { key: holding.key, oreClaimedAt: holding.oreClaimedAt }, data: { oreClaimedAt: ready.claimedAt },
    });
    if (claimed.count !== 1) throw new RaceLostError("mine claim");
    const paid = await grantRewards(tx, pilotId, { credits: 0, ore: ready.ore });
    if (paid.ore === 0) throw new EconomyError("You cannot carry any more ore.");
  });
}

/** Everyone there flies home and the pirates move back in. */
export function abandon(who: Commander, input: { holdingKey: string }): Promise<void> {
  return holdingCommand(who, input.holdingKey, async ({ tx, now, pilotId }, holding) => {
    assertOwner(holding, pilotId);
    await assertNoSiege(tx, holding.key);
    const { travelMs } = await loadPerks(tx, pilotId);
    const fleets = await tx.fleet.findMany({
      where: { holdingKey: holding.key, pilotId, status: { in: ["garrison", "travelling"] } },
    });
    for (const fleet of fleets) {
      await (fleet.status === "garrison" ? turnHome(tx, fleet, now, travelMs) : turnAround(tx, fleet, now));
    }
    await tx.holding.update({
      where: { key: holding.key },
      data: {
        ownerId: null, capturedAt: null, protectedUntil: null, oreClaimedAt: null,
        defenceHour: LAND.DEFAULT_DEFENCE_HOUR, pendingDefenceHour: null, pendingDefenceHourAt: null,
      },
    });
  });
}
