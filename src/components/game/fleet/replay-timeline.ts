/** One clock for every animation in a battle replay, so they pause, finish and start again together. */
export class ReplayTimeline {
  private readonly running = new Set<Animation>();
  private startedAt: number | null = null;
  private heldAt = 0;

  constructor(readonly totalMs: number) {}

  now(): number {
    const at = this.startedAt === null ? this.heldAt : performance.now() - this.startedAt;
    return Math.min(this.totalMs, at);
  }

  /** Plays `keyframes` from `delay` on this clock. Returns the function that removes it. */
  add(element: Element, keyframes: Keyframe[], timing: { delay: number; duration: number; easing?: string }): () => void {
    const animation = element.animate(keyframes, { ...timing, fill: "both" });
    if (this.startedAt === null) animation.pause();
    animation.currentTime = this.now();
    this.running.add(animation);
    return () => {
      this.running.delete(animation);
      animation.cancel();
    };
  }

  play(): void {
    if (this.startedAt !== null || this.now() >= this.totalMs) return;
    this.startedAt = performance.now() - this.heldAt;
    // play() rewinds an animation that is already over, so the time is set again after it.
    this.running.forEach((animation) => {
      animation.play();
      animation.currentTime = this.heldAt;
    });
  }

  pause(): void {
    if (this.startedAt !== null) this.seek(this.now());
  }

  /** Holds the scene at one moment. */
  seek(atMs: number): void {
    this.heldAt = Math.min(this.totalMs, atMs);
    this.startedAt = null;
    this.running.forEach((animation) => {
      animation.pause();
      animation.currentTime = this.heldAt;
    });
  }
}
