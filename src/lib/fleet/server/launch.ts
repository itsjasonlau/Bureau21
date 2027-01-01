import type { Holding } from "@prisma/client";
import { EconomyError, type Db } from "@/lib/economy";
import { isEmailVerified } from "@/lib/email-verification";
import { LAND } from "@/lib/fleet/config";
import { holdingCommand, type CommandContext, type Commander } from "@/lib/fleet/server/command";
import { LIMITS } from "@/lib/fleet/server/limits";
import { loadSite } from "@/lib/fleet/server/site";
import { findRequest, rememberRequest, takeFromHangar, toStacks } from "@/lib/fleet/server/store";
import { loadPerks } from "@/lib/fleet/server/yard";
import { isEmpty, launchBlock, tonsOf } from "@/lib/fleet/rules";
import type { ShipCounts } from "@/lib/fleet/types";

const LIMIT_TEXT = LAND.BATTLE_LIMIT_TONS.toLocaleString("en-US");

/** Without a mail key nobody can verify, so nobody is asked to. */
export function isEmailOk(user: { emailVerified: Date | null; createdAt: Date }): boolean {
  const canSendEmail = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
  return !canSendEmail || isEmailVerified(user);
}

async function assertMayTakeLand({ tx, userId, pilotId, now }: CommandContext): Promise<void> {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId }, select: { createdAt: true, emailVerified: true },
  });
  const yard = await tx.shipyard.findUniqueOrThrow({ where: { pilotId }, select: { raidsFinished: true } });
  const blocked = launchBlock(
    { accountCreatedAt: user.createdAt, raidsFinished: yard.raidsFinished, emailOk: isEmailOk(user) }, now,
  );
  if (blocked) throw new EconomyError(blocked, 403);
}

async function assertAttackAllowed(context: CommandContext, holding: Holding, tons: number): Promise<void> {
  const { tx, pilotId } = context;
  await assertMayTakeLand(context);
  if (tons < LAND.MIN_ATTACK_TONS) {
    throw new EconomyError(`An attack needs at least ${LAND.MIN_ATTACK_TONS} tons of ships.`);
  }
  if (tons > LAND.BATTLE_LIMIT_TONS) throw new EconomyError(`An attack can have at most ${LIMIT_TEXT} tons of ships.`);

  const attacks = await tx.fleet.findMany({
    where: { pilotId, purpose: "attack", status: { in: ["travelling", "sieging"] } }, select: { holdingKey: true },
  });
  if (attacks.some((attack) => attack.holdingKey === holding.key)) {
    throw new EconomyError("You already have a fleet attacking this holding.", 409);
  }
  const owned = await tx.holding.count({ where: { ownerId: pilotId } });
  if (owned + attacks.length >= LAND.MAX_HOLDINGS) {
    throw new EconomyError(`You can hold ${LAND.MAX_HOLDINGS} places at most, counting attacks under way.`);
  }
}

async function assertGarrisonRoom(tx: Db, holding: Holding, pilotId: string, tons: number): Promise<void> {
  const { fleets } = await loadSite(tx, holding.key);
  const committed = fleets
    .filter((fleet) => fleet.pilotId === pilotId && fleet.purpose === "garrison")
    .reduce((sum, fleet) => sum + fleet.tons, 0);
  if (committed + tons <= LAND.BATTLE_LIMIT_TONS) return;
  const room = Math.max(0, LAND.BATTLE_LIMIT_TONS - committed).toLocaleString("en-US");
  throw new EconomyError(`A garrison can have at most ${LIMIT_TEXT} tons. This one has room for ${room} more.`);
}

async function assertFleetSlot(tx: Db, pilotId: string): Promise<void> {
  const away = await tx.fleet.count({ where: { pilotId, status: { not: "garrison" } } });
  if (away >= LIMITS.FLEETS_AWAY) {
    throw new EconomyError(`You can have ${LIMITS.FLEETS_AWAY} fleets away at once. Wait for one to come home.`);
  }
}

/** An attack, or reinforcements when the holding is the pilot's own. */
export function launch(
  who: Commander,
  input: { holdingKey: string; ships: ShipCounts; requestKey: string },
): Promise<void> {
  return holdingCommand(who, input.holdingKey, async (context, holding) => {
    const { tx, pilotId, now } = context;
    if (await findRequest(tx, pilotId, "launch", input.requestKey)) return;
    if (isEmpty(input.ships)) throw new EconomyError("Choose some ships to send.");

    const tons = tonsOf(input.ships);
    const isOwn = holding.ownerId === pilotId;
    await (isOwn ? assertGarrisonRoom(tx, holding, pilotId, tons) : assertAttackAllowed(context, holding, tons));
    await assertFleetSlot(tx, pilotId);
    const { travelMs } = await loadPerks(tx, pilotId);

    await takeFromHangar(tx, pilotId, input.ships);
    const fleet = await tx.fleet.create({
      data: {
        pilotId, holdingKey: holding.key, purpose: isOwn ? "garrison" : "attack", status: "travelling",
        departedAt: now, arrivesAt: new Date(now.getTime() + travelMs), stacks: { create: toStacks(input.ships) },
      },
    });
    await rememberRequest(tx, { pilotId, kind: "launch", requestKey: input.requestKey, refId: fleet.id });
  });
}
