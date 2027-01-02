import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playFight, type Floor } from "@/lib/fight/play";
import type { FightReplay } from "@/lib/fight/replay";

const life = { start: 20, max: 20 };
const replay: FightReplay = {
  winner: "you", you: life, rival: life,
  blows: [
    { by: "you", damage: 10, kind: "hit", lifeLeft: 10 },
    { by: "rival", damage: 0, kind: "dodge", lifeLeft: 20 },
    { by: "you", damage: 10, kind: "crit", lifeLeft: 0 },
  ],
};
const LONGER_THAN_A_FIGHT_MS = 10_000;

function play(floor: () => Floor | null, over: Partial<Parameters<typeof playFight>[0]> = {}) {
  const onBlow = vi.fn();
  const onEnd = vi.fn();
  const stop = playFight({ replay, blows: replay.blows, floor, isStill: false, onBlow, onEnd, ...over });
  return { onBlow, onEnd, stop };
}
const newFloor = () => ({ strike: vi.fn(), finish: vi.fn(), reset: vi.fn() });

describe("playFight", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("shows every blow once and in order, then ends once", () => {
    const floor = newFloor();
    const { onBlow, onEnd } = play(() => floor);
    vi.advanceTimersByTime(LONGER_THAN_A_FIGHT_MS);

    expect(floor.strike.mock.calls.map(([by]) => by)).toEqual(["you", "rival", "you"]);
    expect(onBlow.mock.calls).toEqual([[1], [2], [3]]);
    expect(floor.finish).toHaveBeenCalledExactlyOnceWith("you", false);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("uses a floor that opens in the middle of the fight", () => {
    const floor = newFloor();
    let open: Floor | null = null;
    const { onBlow } = play(() => open);
    while (onBlow.mock.calls.length < 2) vi.advanceTimersByTime(10);
    open = floor;
    vi.advanceTimersByTime(LONGER_THAN_A_FIGHT_MS);

    expect(floor.strike).toHaveBeenCalledOnce();
    expect(floor.finish).toHaveBeenCalledOnce();
  });

  it("still ends when nothing can show it", () => {
    const { onEnd } = play(() => null);
    vi.advanceTimersByTime(LONGER_THAN_A_FIGHT_MS);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("goes straight to the result with reduced motion", () => {
    const floor = newFloor();
    const { onBlow, onEnd } = play(() => floor, { isStill: true });
    vi.advanceTimersByTime(0);
    expect([floor.strike, onBlow].every((f) => f.mock.calls.length === 0)).toBe(true);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("does nothing more once stopped", () => {
    const { onBlow, onEnd, stop } = play(() => null);
    while (onBlow.mock.calls.length < 1) vi.advanceTimersByTime(10);
    stop();
    vi.advanceTimersByTime(LONGER_THAN_A_FIGHT_MS);
    expect(onBlow).toHaveBeenCalledOnce();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("leaves the loser standing when time ran out", () => {
    const floor = newFloor();
    const short = { ...replay, blows: replay.blows.slice(0, 2) };
    play(() => floor, { replay: short, blows: short.blows });
    vi.advanceTimersByTime(LONGER_THAN_A_FIGHT_MS);
    expect(floor.finish).toHaveBeenCalledWith("you", true);
  });
});
