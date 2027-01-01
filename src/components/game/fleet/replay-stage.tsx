"use client";

import { memo, useEffect, useRef, type CSSProperties } from "react";
import { ShipTop } from "@/components/game/fleet/art";
import type { ReplayTimeline } from "@/components/game/fleet/replay-timeline";
import { SHIPS } from "@/lib/fleet/config";
import type { ShipKey } from "@/lib/fleet/types";
import { REPLAY_MS, REPLAY_TOTAL_MS, type ReplayScript, type ReplayShip, type ReplayShot, type ReplaySide } from "@/lib/fleet-view/replay";

/** Widescreen shows your fleet on the left, a phone shows it at the bottom. */
export type StageShape = "wide" | "tall";

/** Stage height and ship lengths in percent of the stage width, which is what cqw measures. */
const STAGE_HEIGHT: Record<StageShape, number> = { wide: 52, tall: 112 };
const SHIP_LENGTH: Record<StageShape, Record<ShipKey, number>> = {
  wide: { clerk: 3.7, bailiff: 6.2, inspector: 14 },
  tall: { clerk: 7.6, bailiff: 12.8, inspector: 26 },
};
const HEADING: Record<StageShape, Record<ReplaySide, number>> = {
  wide: { you: 90, them: -90 },
  tall: { you: 0, them: 180 },
};
const TOP_SIZES = "128px";
const FIGHT_ENDS_MS = REPLAY_MS.intro + REPLAY_MS.rounds;
const BOLT_MS = { swarm: 260, screen: 320, lance: 420 };

interface Spot {
  x: number;
  y: number;
}

function spotOf(shape: StageShape, depth: number, across: number): Spot {
  const height = STAGE_HEIGHT[shape];
  return shape === "wide" ? { x: depth, y: (across / 100) * height } : { x: across, y: (1 - depth / 100) * height };
}

const move = ({ x, y }: Spot, turn: number) => `translate(${x}cqw, ${y}cqw) rotate(${turn}deg)`;

interface ActorProps {
  ship: ReplayShip;
  shape: StageShape;
  /** Whether this ship's side won. */
  won: boolean;
  /** Painted as a pirate, not as a pilot's ship. */
  pirate: boolean;
  timeline: ReplayTimeline;
}

function flightPath({ ship, shape, won }: Omit<ActorProps, "timeline" | "pirate">): Keyframe[] {
  const forward = ship.side === "you" ? 1 : -1;
  const heading = HEADING[shape][ship.side];
  const at = (advance: number, turn = 0) => move(spotOf(shape, ship.depth + forward * advance, ship.across), heading + turn);
  const fought = { offset: FIGHT_ENDS_MS / REPLAY_TOTAL_MS, transform: at(4) };
  const start = [
    { offset: 0, transform: at(-46), easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    { offset: REPLAY_MS.intro / REPLAY_TOTAL_MS, transform: at(0) },
  ];
  if (ship.destroyedAt !== null) return [...start, fought, { offset: 1, transform: at(5) }];
  if (won) return [...start, { ...fought, easing: "ease-out" }, { offset: 1, transform: at(9) }];
  return [
    ...start,
    { ...fought, easing: "ease-in" },
    { offset: 0.9, transform: at(-4, 150), easing: "ease-in" },
    { offset: 1, transform: at(-52, 180) },
  ];
}

const HALVES = [
  { part: "fleet-wreck--fore", x: -18, y: -46, turn: -34 },
  { part: "fleet-wreck--aft", x: 26, y: 40, turn: 41 },
];

const BURST: Keyframe[] = [
  { opacity: 0, transform: "scale(0.2)" },
  { opacity: 1, transform: "scale(0.9)", offset: 0.18 },
  { opacity: 0, transform: "scale(1.5)" },
];
const SHOCKWAVE: Keyframe[] = [
  { opacity: 0, transform: "scale(0.2)", offset: 0 },
  { opacity: 0.9, transform: "scale(0.25)", offset: 0.02 },
  { opacity: 0, transform: "scale(1.7)", offset: 1 },
];

const driftApart = ({ x, y, turn }: (typeof HALVES)[number]): Keyframe[] => [
  { opacity: 0, transform: "none", offset: 0 },
  { opacity: 1, transform: "none", offset: 0.02, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" },
  { opacity: 0.8, transform: `translate(${x}%, ${y}%) rotate(${turn}deg)`, offset: 1 },
];

/** The two halves of a broken hull and the blast that made them. */
function Wreck({ ship, pirate, isRival, at, timeline }: { ship: ShipKey; pirate: boolean; isRival: boolean; at: number; timeline: ReplayTimeline }) {
  const halves = useRef<(HTMLDivElement | null)[]>([]);
  const blast = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const drift = { delay: at, duration: Math.max(600, REPLAY_TOTAL_MS - at) };
    const stops = [
      ...HALVES.map((half, i) => timeline.add(halves.current[i]!, driftApart(half), drift)),
      timeline.add(blast.current!, BURST, { delay: at - 40, duration: 620, easing: "ease-out" }),
      timeline.add(ring.current!, SHOCKWAVE, { delay: at, duration: 700, easing: "ease-out" }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [at, timeline]);

  return (
    <>
      {HALVES.map(({ part }, i) => (
        <div key={part} ref={(node) => { halves.current[i] = node; }} className="absolute inset-0 opacity-0">
          <ShipTop ship={ship} pirate={pirate} sizes={TOP_SIZES} className={`fleet-wreck ${isRival ? "fleet-wreck--rival" : ""} h-full w-full ${part}`} />
        </div>
      ))}
      <div ref={ring} className="fleet-shockwave" />
      <div ref={blast} className="fleet-blast" />
    </>
  );
}

/** One ship: flies in, holds the line, then breaks in two, turns for home or advances. */
const Actor = memo(function Actor({ ship, shape, won, pirate, timeline }: ActorProps) {
  const hull = useRef<HTMLDivElement>(null);
  const whole = useRef<HTMLDivElement>(null);
  const { destroyedAt } = ship;
  const isRival = ship.side === "them" && !pirate;

  useEffect(() => {
    const stops = [timeline.add(hull.current!, flightPath({ ship, shape, won }), { delay: 0, duration: REPLAY_TOTAL_MS })];
    if (ship.destroyedAt !== null) {
      stops.push(timeline.add(whole.current!, [{ opacity: 1 }, { opacity: 0 }], { delay: ship.destroyedAt, duration: 90 }));
    }
    return () => stops.forEach((stop) => stop());
  }, [ship, shape, won, timeline]);

  const length = SHIP_LENGTH[shape][ship.ship];
  const size = { width: `${length}cqw`, height: `${length}cqw`, margin: `${-length / 2}cqw 0 0 ${-length / 2}cqw` };
  return (
    <div ref={hull} className="absolute left-0 top-0" style={size}>
      <div ref={whole} className={`absolute inset-0 ${isRival ? "fleet-hostile" : ""}`}>
        <ShipTop ship={ship.ship} pirate={pirate} sizes={TOP_SIZES} className="relative h-full w-full" />
      </div>
      {destroyedAt !== null ? <Wreck ship={ship.ship} pirate={pirate} isRival={isRival} at={destroyedAt} timeline={timeline} /> : null}
    </div>
  );
});

function aim(shape: StageShape, shot: ReplayShot): { style: CSSProperties; length: number } {
  const from = spotOf(shape, shot.from.depth, shot.from.across);
  const to = spotOf(shape, shot.to.depth, shot.to.across);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const turn = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return { length, style: { width: `${length}cqw`, transform: move(from, turn) } };
}

const BEAM: Keyframe[] = [
  { opacity: 0, transform: "scaleX(0)", offset: 0 },
  { opacity: 1, transform: "scaleX(1)", offset: 0.35 },
  { opacity: 1, transform: "scaleX(1)", offset: 0.6 },
  { opacity: 0, transform: "scaleX(1)", offset: 1 },
];
const SPARK: Keyframe[] = [
  { opacity: 0, transform: "scale(0.3)" },
  { opacity: 1, transform: "scale(1)", offset: 0.25 },
  { opacity: 0, transform: "scale(0.7)" },
];

const thrownOver = (length: number): Keyframe[] =>
  [
    { opacity: 0, share: 0, offset: 0 },
    { opacity: 1, share: 0.1, offset: 0.1 },
    { opacity: 1, share: 0.86, offset: 0.95 },
    { opacity: 0, share: 0.9, offset: 1 },
  ].map(({ share, ...frame }) => ({ ...frame, transform: `translateX(${length * share}cqw)` }));

/** Lances draw a line across the field, the smaller guns throw short bolts along it. */
function Bolt({ shot, shape, timeline }: { shot: ReplayShot; shape: StageShape; timeline: ReplayTimeline }) {
  const light = useRef<HTMLDivElement>(null);
  const spark = useRef<HTMLDivElement>(null);
  const { weapon } = SHIPS[shot.from.ship];
  const isBeam = weapon === "lance";
  const { length, style } = aim(shape, shot);

  useEffect(() => {
    const duration = BOLT_MS[weapon];
    const stops = [
      timeline.add(light.current!, isBeam ? BEAM : thrownOver(length), { delay: shot.at, duration }),
      timeline.add(spark.current!, SPARK, { delay: shot.at + duration * (isBeam ? 0.3 : 0.9), duration: 260 }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [shot, weapon, isBeam, length, timeline]);

  return (
    <div className="absolute left-0 top-0 h-0 origin-left" style={style}>
      <div ref={light} className={`fleet-bolt fleet-bolt--${weapon} fleet-bolt--${shot.from.side}`} />
      <div ref={spark} className="fleet-spark" />
    </div>
  );
}

interface ReplayStageProps {
  script: ReplayScript;
  shape: StageShape;
  winner: ReplaySide;
  isPirates: boolean;
  /** Rounds already over, so only the fire of the round being fought is on the page. */
  round: number;
  timeline: ReplayTimeline;
}

/** The fight itself. Decoration: the numbers beside it and the summary say the same in words. */
export function ReplayStage({ script, shape, winner, isPirates, round, timeline }: ReplayStageProps) {
  return (
    <div aria-hidden="true" className="fleet-field relative w-full overflow-hidden" style={{ aspectRatio: `100 / ${STAGE_HEIGHT[shape]}` }}>
      {script.ships.map((ship) => (
        <Actor key={ship.id} ship={ship} shape={shape} won={ship.side === winner} pirate={isPirates && ship.side === "them"} timeline={timeline} />
      ))}
      {script.shots
        .filter((shot) => shot.round === round)
        .map((shot) => (
          <Bolt key={shot.id} shot={shot} shape={shape} timeline={timeline} />
        ))}
    </div>
  );
}
