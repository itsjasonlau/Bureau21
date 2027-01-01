/** Decides how much of each dome to draw, from how far away it is and how well the device keeps up. */
import { QUALITY, type Quality } from "@/lib/garden/quality";
import type { Point } from "@/lib/garden/layout";
import type { PlantDetail } from "./beds";
import type { DomeView } from "./domes";
import type { Together } from "./together";

/** Camera distance, for a square picture, past which a dome's small things are only a few pixels wide. */
const FAR_FROM = 62;
/** The camera has to come this much closer before the full look is back, so it never flickers between the two. */
const BACK_AT = 0.92;
/** Another dome has to be this much nearer to the middle of the picture before it takes over as the detailed one. */
const TAKE_OVER = 1.5;
/** Light models are built in small steps, this many frames apart: soon while the picture is still, slowly while it moves. */
const BUILD_STILL = 2;
const BUILD_MOVING = 12;

export class Detail {
  private quality: Quality = QUALITY[0];
  private far = false;
  private simplePlants = false;
  private frame = 0;
  private focus: DomeView | null = null;

  constructor(private readonly together: Together) {}

  set level(level: number) { this.quality = QUALITY[level]; }
  get every(): number { return this.quality.every; }
  get isPlain(): boolean { return this.quality.fullDomes <= 1; }
  get isFar(): boolean { return this.far; }
  get plants(): PlantDetail { return !this.simplePlants ? "full" : this.far ? "far" : "near"; }
  get isSparse(): boolean { return this.quality.sparse; }

  /** True on the frames when plants are worked out again. */
  isDue(): boolean { return this.frame % this.quality.every === 0; }

  /** Returns true when a dome changed its look, so shadows can follow. */
  update(domes: readonly DomeView[], distance: number, at: Point, isMoving: boolean): boolean {
    this.frame++;
    const { simpleFar, air, sparse, simplePlantsFrom, fullDomes } = this.quality;
    const waiting = simpleFar ? domes.find((d) => !d.far) : undefined;
    if (this.frame % (isMoving ? BUILD_MOVING : BUILD_STILL) === 0) waiting?.prepareFar();
    this.simplePlants = distance > simplePlantsFrom * (this.simplePlants ? BACK_AT : 1);
    this.far = simpleFar && !waiting && !domes.some((d) => d.waking) && distance > FAR_FROM * (this.far ? BACK_AT : 1);
    this.together.showFar(this.far, domes);
    this.chooseFocus(domes, at);
    return domes.map((dome) => {
      const isFull = fullDomes > 1 || (fullDomes === 1 && dome === this.focus);
      const isSimple = !isFull && dome.far !== null && !dome.waking;
      return dome.setDetail(this.far ? "none" : isSimple ? "simple" : "full", air, sparse);
    }).some(Boolean);
  }

  private chooseFocus(domes: readonly DomeView[], at: Point): void {
    const reach = (d: DomeView) => Math.hypot(d.dome.x - at.x, d.dome.z - at.z) - d.dome.radius;
    const nearest = domes.reduce<DomeView | null>((best, d) => (best && reach(best) <= reach(d) ? best : d), null);
    const isGone = !this.focus || !domes.includes(this.focus);
    if (nearest && (isGone || reach(nearest) + TAKE_OVER < reach(this.focus ?? nearest))) this.focus = nearest;
  }
}
