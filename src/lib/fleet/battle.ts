import { BATTLE, NO_SHIPS, SHIPS, TONS_PER_ALLOY, WEAPON_BEATS } from "@/lib/fleet/config";
import { seededRandom, type Random } from "@/lib/fleet/random";
import { isEmpty, tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type BattleOutcome, type ShipCounts, type ShipKey, type Side } from "@/lib/fleet/types";

/** Tonnage per ship type. Fractional during a fight; whole ships are settled at the end. */
type Hull = Record<ShipKey, number>;

interface FightState {
  attacker: Hull;
  defender: Hull;
  broken: Side | null;
}

const EPSILON = 1e-9;

const mapShips = (value: (key: ShipKey) => number): Hull =>
  Object.fromEntries(SHIP_KEYS.map((key) => [key, value(key)])) as Hull;

const total = (hull: Hull): number => SHIP_KEYS.reduce((sum, key) => sum + hull[key], 0);

const swing = (size: number, random: Random): number => 1 - size + 2 * size * random();

function matchup(from: ShipKey, to: ShipKey): number {
  const shooter = SHIPS[from].weapon;
  const target = SHIPS[to].weapon;
  if (WEAPON_BEATS[shooter] === target) return BATTLE.COUNTER;
  return WEAPON_BEATS[target] === shooter ? 1 / BATTLE.COUNTER : 1;
}

/** Tonnage `from` destroys in one round, spread over the target's ships by tonnage. */
function roundDamage(from: Hull, to: Hull, fortune: number, random: Random): Hull {
  const force = BATTLE.DAMAGE_PER_ROUND * fortune * swing(BATTLE.ROUND_SWING, random);
  const targetTons = total(to);
  return mapShips((key) => {
    const fire = SHIP_KEYS.reduce((sum, shooter) => sum + from[shooter] * matchup(shooter, key), 0);
    return Math.min(to[key], (to[key] / targetTons) * force * fire);
  });
}

/** Share of a round's damage a side can take before it reaches the breaking point. */
function shareUntilBreak(start: number, now: number, damage: number): number {
  return (BATTLE.BREAK_AT_LOSS * start - (start - now)) / damage;
}

function fight(start: FightState, random: Random): FightState[] {
  const attackerFortune = swing(BATTLE.BATTLE_SWING, random);
  const defenderFortune = swing(BATTLE.BATTLE_SWING, random);
  const states: FightState[] = [];
  let state = start;
  while (!state.broken && states.length < BATTLE.MAX_ROUNDS) {
    const { attacker, defender } = state;
    const toDefender = roundDamage(attacker, defender, attackerFortune, random);
    const toAttacker = roundDamage(defender, attacker, defenderFortune, random);
    const attackerShare = shareUntilBreak(total(start.attacker), total(attacker), total(toAttacker));
    const defenderShare = shareUntilBreak(total(start.defender), total(defender), total(toDefender));
    const share = Math.min(1, attackerShare, defenderShare);
    const firstToBreak: Side = attackerShare <= defenderShare ? "attacker" : "defender";
    state = {
      attacker: mapShips((key) => attacker[key] - share * toAttacker[key]),
      defender: mapShips((key) => defender[key] - share * toDefender[key]),
      broken: Math.min(attackerShare, defenderShare) <= 1 ? firstToBreak : null,
    };
    states.push(state);
  }
  return states;
}

/** Rounds part-destroyed ships up or down by chance, then hands ships back until the loss is within the cap. */
function wholeLosses(before: ShipCounts, after: Hull, random: Random): ShipCounts {
  const rolled = mapShips((key) => {
    const exact = before[key] - after[key] / SHIPS[key].tons;
    return Math.min(before[key], Math.floor(exact + EPSILON + random()));
  });
  const cap = BATTLE.BREAK_AT_LOSS * tonsOf(before) + EPSILON;
  return [...SHIP_KEYS].reverse().reduce((lost, key) => {
    const over = tonsOf(lost) - cap;
    if (over <= 0) return lost;
    return { ...lost, [key]: lost[key] - Math.min(lost[key], Math.ceil(over / SHIPS[key].tons)) };
  }, rolled);
}

/** Tonnage left after each round, scaled so the last round matches the whole ships lost. */
function tonnageCurve(start: number, lost: number, left: readonly number[]): number[] {
  const fought = start - left[left.length - 1];
  return left.map((tons) => start - (fought > 0 ? Math.round((lost * (start - tons)) / fought) : 0));
}

function winnerOf(last: FightState, attackerTons: number, defenderTons: number): Side {
  if (last.broken) return last.broken === "attacker" ? "defender" : "attacker";
  return total(last.attacker) / attackerTons > total(last.defender) / defenderTons ? "attacker" : "defender";
}

export function resolveBattle(input: { attacker: ShipCounts; defender: ShipCounts; seed: string }): BattleOutcome {
  const before = { attackerBefore: { ...input.attacker }, defenderBefore: { ...input.defender } };
  if (isEmpty(input.attacker) || isEmpty(input.defender)) {
    const winner: Side = isEmpty(input.attacker) ? "defender" : "attacker";
    return { winner, ...before, attackerLost: { ...NO_SHIPS }, defenderLost: { ...NO_SHIPS }, rounds: [] };
  }

  const random = seededRandom(input.seed);
  const hull = (ships: ShipCounts) => mapShips((key) => ships[key] * SHIPS[key].tons);
  const states = fight({ attacker: hull(input.attacker), defender: hull(input.defender), broken: null }, random);
  const last = states[states.length - 1];
  const attackerLost = wholeLosses(input.attacker, last.attacker, random);
  const defenderLost = wholeLosses(input.defender, last.defender, random);

  const attackerTons = tonsOf(input.attacker);
  const defenderTons = tonsOf(input.defender);
  const attackerCurve = tonnageCurve(attackerTons, tonsOf(attackerLost), states.map((s) => total(s.attacker)));
  const defenderCurve = tonnageCurve(defenderTons, tonsOf(defenderLost), states.map((s) => total(s.defender)));
  return {
    winner: winnerOf(last, attackerTons, defenderTons),
    ...before,
    attackerLost,
    defenderLost,
    rounds: states.map((_, i) => ({ attackerTons: attackerCurve[i], defenderTons: defenderCurve[i] })),
  };
}

/** Alloy recovered from wrecks. Worked in whole percents so exact amounts are not lost to rounding. */
export function salvage(outcome: BattleOutcome): { attackerAlloy: number; defenderAlloy: number } {
  const attackerTons = tonsOf(outcome.attackerLost);
  const defenderTons = tonsOf(outcome.defenderLost);
  const ownerPercent = Math.round(BATTLE.OWNER_SALVAGE * 100);
  const winnerPercent = Math.round(BATTLE.WINNER_SALVAGE * 100);
  const share = (side: Side, ownTons: number) => {
    const prize = outcome.winner === side ? winnerPercent * (attackerTons + defenderTons) : 0;
    return Math.floor((ownerPercent * ownTons + prize) / (100 * TONS_PER_ALLOY));
  };
  return { attackerAlloy: share("attacker", attackerTons), defenderAlloy: share("defender", defenderTons) };
}
