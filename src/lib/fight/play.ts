import { beatMs, blowTiming, isTimeUp, type FightReplay, type ReplayBlow } from "./replay";

/** What shows the fight. */
export interface Floor {
  strike: (by: "you" | "rival", kind: ReplayBlow["kind"], beat: number) => void;
  finish: (winner: "you" | "rival", isStanding: boolean) => void;
  reset: () => void;
}

interface PlayOptions {
  replay: FightReplay;
  blows: readonly ReplayBlow[];
  /** Asked for before every move: the floor may open late, or open again. */
  floor: () => Floor | null;
  isStill: boolean;
  onBlow: (shown: number) => void;
  onEnd: () => void;
}

const FIRST_BLOW_MS = 260;
/** The last blow gets a moment before the verdict. */
const VERDICT_MS = 550;

/** Plays a finished fight blow by blow. Returns what stops it. */
export function playFight({ replay, blows, floor, isStill, onBlow, onEnd }: PlayOptions): () => void {
  const beat = beatMs(blows.length);
  const { landsMs } = blowTiming(beat);
  // One timer runs the whole fight, so a slow page cannot start two blows at once.
  let timer: ReturnType<typeof setTimeout>;
  const wait = (run: () => void, ms: number) => { timer = setTimeout(run, ms); };
  const finish = (pause: number) => {
    floor()?.finish(replay.winner, isTimeUp(replay));
    wait(onEnd, pause);
  };
  const next = (index: number) => {
    const blow = blows[index];
    if (!blow) {
      finish(VERDICT_MS);
      return;
    }
    floor()?.strike(blow.by, blow.kind, beat);
    wait(() => {
      onBlow(index + 1);
      wait(() => next(index + 1), beat - landsMs);
    }, landsMs);
  };
  floor()?.reset();
  if (isStill) finish(0);
  else wait(() => next(0), FIRST_BLOW_MS);
  return () => clearTimeout(timer);
}
