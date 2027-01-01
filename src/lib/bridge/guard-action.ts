import { placeArt, type FleetArt } from "@/lib/bridge/art";
import { placeName, soonestAttacks, unguardedLand, weakLand, type PirateThreat } from "@/lib/bridge/land-watch";
import type { NextAction } from "@/lib/bridge/next-action";
import { YARD_HREF } from "@/lib/bridge/path";
import { SHIPS, YARD } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type FleetState, type IncomingView } from "@/lib/fleet/types";
import { formatDuration, formatTons } from "@/lib/fleet-view/format";
import { maxBatches } from "@/lib/fleet-view/preview";

const EMPTY_LAND = "Nothing is guarding it, and empty land is lost without a fight.";

const artFor = (state: FleetState, key: string): { art?: FleetArt } => {
  const kind = state.holdings.find((holding) => holding.key === key)?.kind;
  return kind ? { art: placeArt(kind) } : {};
};

export const canOrderShips = (state: FleetState): boolean =>
  state.orders.length < YARD.MAX_OPEN_ORDERS && SHIP_KEYS.some((ship) => maxBatches(state, ship).batches > 0);

const QUICKEST_BUILD_MS = Math.min(...SHIP_KEYS.map((ship) => SHIPS[ship].batchAlloy)) * YARD.BUILD_MS_PER_ALLOY;

const travelTime = (state: FleetState, key: string): number =>
  (state.holdings.find((holding) => holding.key === key)?.travelSeconds ?? 0) * 1000;

/** Whether ships that are ready, or ordered now, can still join the battle. */
function canHelp(state: FleetState, attack: IncomingView, nowMs: number): boolean {
  const isReady = tonsOf(state.hangar) > 0;
  if (!isReady && !canOrderShips(state)) return false;
  const queueEndsAt = Math.max(nowMs, ...state.orders.map((order) => Date.parse(order.completesAt)));
  const leavesAt = isReady ? nowMs : queueEndsAt + QUICKEST_BUILD_MS;
  return leavesAt + travelTime(state, attack.holdingKey) < Date.parse(attack.battleAt);
}

const pirateOdds = ({ guardTons, pirateTons }: PirateThreat): string =>
  guardTons === 0 ? EMPTY_LAND : `They will bring ${formatTons(pirateTons)} against the ${formatTons(guardTons)} on guard.`;

function attackSummary(state: FleetState, attack: IncomingView, threat: PirateThreat | undefined): string {
  if (threat) return pirateOdds(threat);
  const isBare = unguardedLand(state).some((holding) => holding.key === attack.holdingKey);
  const where = attack.status === "sieging" ? "there now" : "on the way";
  return `${attack.attackerName} has a ${attack.size} fleet ${where}.${isBare ? ` ${EMPTY_LAND}` : ""}`;
}

/**
 * The soonest attack the pilot can do something about. Pirates only count where
 * they outnumber the guards. The fleet strip warns about the rest.
 */
function attackAction(state: FleetState, nowMs: number): NextAction | null {
  const weak = weakLand(state);
  const threatTo = (attack: IncomingView) =>
    attack.isPirates ? weak.find((threat) => threat.holding.key === attack.holdingKey) : undefined;
  const attack = soonestAttacks(state).find((one) => (!one.isPirates || threatTo(one)) && canHelp(state, one, nowMs));
  if (!attack) return null;

  const isReady = tonsOf(state.hangar) > 0;
  const travel = formatDuration(travelTime(state, attack.holdingKey));
  const help = isReady ? `Ships take ${travel} to get there, so send help in time.` : `You have no ships ready. New ones still need ${travel} to get there.`;
  const place = placeName(state, attack.holdingKey);
  const others = state.incoming.length - 1;
  const more = others > 0 ? ` ${others} more ${others === 1 ? "attack is" : "attacks are"} coming.` : "";
  return {
    title: attack.isPirates ? `Pirates are coming for ${place}` : `${place} is under attack`,
    detail: `${attackSummary(state, attack, threatTo(attack))} ${help}${more}`,
    action: isReady ? { label: `Defend ${place}`, href: "/war" } : { label: "Build ships", href: `${YARD_HREF}#order` },
    clock: { to: Date.parse(attack.battleAt), lead: "Battle in", done: "The battle is due now" },
    isUrgent: true,
    ...artFor(state, attack.holdingKey),
  };
}

/** Land about to be lost, or open to anyone. Ships sent to a battle they would miss are no help. */
export function guardAction(state: FleetState, nowMs: number): NextAction | null {
  const attacked = attackAction(state, nowMs);
  if (attacked) return attacked;
  const isUnderAttack = (key: string) => state.incoming.some((attack) => attack.holdingKey === key);
  const bare = unguardedLand(state).filter((holding) => !isUnderAttack(holding.key));
  const open = bare.find((holding) => !holding.protectedUntil || Date.parse(holding.protectedUntil) <= nowMs) ?? bare[0];
  if (!open || tonsOf(state.hangar) === 0) return null;
  return {
    title: `Send ships to guard ${open.name}`,
    detail: `${EMPTY_LAND} You have ${formatTons(tonsOf(state.hangar))} ready.`,
    action: { label: `Guard ${open.name}`, href: "/war#map" },
    art: placeArt(open.kind),
  };
}

/** Days ahead of a pirate attack, while the ships to settle it are ready. */
export function reinforceAction(state: FleetState, nowMs: number): NextAction | null {
  const ready = tonsOf(state.hangar);
  const threat = weakLand(state).find(
    ({ holding, attackAt, shortTons }) => ready >= shortTons && nowMs + holding.travelSeconds * 1000 < attackAt,
  );
  if (!threat) return null;
  const { holding, attackAt, shortTons } = threat;
  return {
    title: `Send more guards to ${holding.name}`,
    detail: `Pirates attack your land about once a week. ${pirateOdds(threat)} Send ${formatTons(shortTons)} more and your guards outnumber them. You have ${formatTons(ready)} ready.`,
    action: { label: `Guard ${holding.name}`, href: "/war#map" },
    clock: { to: attackAt, lead: "Pirates attack in", done: "The battle is due now" },
    art: placeArt(holding.kind),
  };
}
