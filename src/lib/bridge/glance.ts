import { placeName, soonestAttacks, unguardedLand, weakLand } from "@/lib/bridge/land-watch";
import { ownLand } from "@/lib/bridge/path";
import { SHIPS } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState, FleetView, HoldingView } from "@/lib/fleet/types";
import { formatNumber } from "@/lib/fleet-view/format";

export interface GlanceCell {
  value: string;
  text: string;
  clock?: { to: number; lead: string; done: string };
  more?: string;
}

export interface FleetGlanceView {
  readyTons: number;
  building: GlanceCell;
  away: GlanceCell;
  land: GlanceCell;
  isThreatened: boolean;
  newReports: number;
}

const count = (amount: number, one: string, many: string) => `${formatNumber(amount)} ${amount === 1 ? one : many}`;

function buildingCell(state: FleetState): GlanceCell {
  const [first, ...rest] = [...state.orders].sort((a, b) => Date.parse(a.completesAt) - Date.parse(b.completesAt));
  if (!first) return { value: "Nothing", text: "The yard is free." };
  const ship = SHIPS[first.ship].name;
  return {
    value: count(first.quantity, ship, `${ship}s`),
    text: "",
    clock: { to: Date.parse(first.completesAt), lead: "Ready in", done: "Ready now" },
    more: rest.length > 0 ? `${count(rest.length, "order", "orders")} after it` : undefined,
  };
}

/** What a moving fleet is doing, and when that ends. */
function movement(fleet: FleetView, place: string): { text: string; clock: GlanceCell["clock"]; at: number } {
  const [text, moment, lead, done] =
    fleet.status === "returning" ? [`Home from ${place}`, fleet.returnsAt, "Lands in", "Landing now"]
    : fleet.status === "sieging" ? [`Besieging ${place}`, fleet.battleAt, "Battle in", "Battle due now"]
    : [`${fleet.purpose === "attack" ? "Attacking" : "Reinforcing"} ${place}`, fleet.arrivesAt, "Arrives in", "Arriving now"];
  const at = moment ? Date.parse(moment) : Number.POSITIVE_INFINITY;
  return { text, at, clock: moment ? { to: at, lead, done } : undefined };
}

function awayCell(state: FleetState): GlanceCell {
  const moving = state.fleets
    .filter((fleet) => fleet.status !== "garrison")
    .map((fleet) => movement(fleet, placeName(state, fleet.holdingKey)))
    .sort((a, b) => a.at - b.at);
  const [next] = moving;
  if (!next) return { value: "None", text: "No fleet is on the move." };
  return { value: count(moving.length, "fleet", "fleets"), text: next.text, clock: next.clock };
}

function landCell(state: FleetState, nowMs: number): GlanceCell {
  const held = ownLand(state);
  const value = `${held.length} of ${state.holdingLimit} places`;
  const [attack] = soonestAttacks(state);
  if (attack) {
    return {
      value: count(state.incoming.length, "attack coming", "attacks coming"),
      text: attack.isPirates ? `Pirates are coming for ${placeName(state, attack.holdingKey)}` : placeName(state, attack.holdingKey),
      clock: { to: Date.parse(attack.battleAt), lead: "Battle in", done: "Battle due now" },
      more: `You hold ${value}`,
    };
  }
  if (held.length === 0) return { value, text: "Pirates hold land you can take." };
  const text = held.map((holding) => holding.name).join(", ");
  const bare = unguardedLand(state).length;
  const weak = weakLand(state).length;
  const more =
    bare > 0 ? `${count(bare, "place has", "places have")} no guard`
    : weak > 0 ? `${count(weak, "place has", "places have")} too few guards`
    : undefined;
  return { value, text, more, clock: landClock(held, nowMs) };
}

/** Protection for a single place, otherwise the next pirate attack on any of them. */
function landClock(held: readonly HoldingView[], nowMs: number): GlanceCell["clock"] {
  const safeUntil = held.length === 1 && held[0].protectedUntil ? Date.parse(held[0].protectedUntil) : 0;
  if (safeUntil > nowMs) return { to: safeUntil, lead: "Protected for", done: "Protection has ended" };
  const attacks = held.flatMap(({ nextPirateAttackAt: at }) => (at ? [Date.parse(at)] : []));
  return attacks.length > 0
    ? { to: Math.min(...attacks), lead: "Pirates attack in", done: "Pirates are due now" }
    : undefined;
}

export function fleetGlance(state: FleetState, nowMs: number): FleetGlanceView {
  return {
    readyTons: tonsOf(state.hangar),
    building: buildingCell(state),
    away: awayCell(state),
    land: landCell(state, nowMs),
    isThreatened: state.incoming.length > 0,
    newReports: state.reports.filter((report) => !report.seen).length,
  };
}
