/** Plot outlines for the land chart. Neighbours share corners, so edges always meet. */

export type Point = readonly [x: number, y: number];

export interface Plot {
  key: string;
  outline: readonly Point[];
  /** Where the holding's mark sits and where routes end. */
  mark: Point;
  /** Side of the mark the label is on. */
  labelSide: "left" | "right";
  /** Corners a route follows from the station to the mark. */
  route: readonly Point[];
}

export interface SectorTitle {
  name: string;
  at: Point;
  anchor: "start" | "end";
}

export interface ChartLayout {
  width: number;
  height: number;
  markRadius: number;
  station: readonly Point[];
  stationRadius: number;
  stationCentre: Point;
  /** Heavy lines between sectors. */
  borders: readonly (readonly [Point, Point])[];
  titles: readonly SectorTitle[];
  plots: readonly Plot[];
}

type PlotRow = [key: string, outline: Point[], mark: Point, via: Point[]];

function toPlots(centre: Point, rows: PlotRow[]): Plot[] {
  return rows.map(([key, outline, mark, via]) => ({
    key,
    outline,
    mark,
    labelSide: mark[0] < centre[0] ? "left" : "right",
    route: [...via, mark],
  }));
}

function buildWide(): ChartLayout {
  const centre: Point = [500, 312];
  const [n, ne, e, se, s, sw, w, nw]: Point[] = [
    [500, 232], [560, 252], [584, 312], [560, 372], [500, 392], [440, 370], [416, 308], [440, 250],
  ];
  const [top, right, bottom, left]: Point[] = [[486, 34], [978, 300], [516, 590], [22, 322]];
  const [hubNw, hubNe, hubSw, hubSe]: Point[] = [[286, 186], [716, 198], [292, 438], [722, 428]];
  const [topA, leftA, topB, rightB]: Point[] = [[262, 38], [24, 194], [742, 36], [976, 178]];
  const [leftC, bottomC, rightD, bottomD]: Point[] = [[22, 448], [268, 592], [978, 446], [748, 590]];
  return {
    width: 1000,
    height: 624,
    markRadius: 36,
    station: [n, ne, e, se, s, sw, w, nw],
    stationRadius: 92,
    stationCentre: centre,
    borders: [[n, top], [e, right], [s, bottom], [w, left]],
    titles: [
      { name: "Tallow Reach", at: [28, 24], anchor: "start" },
      { name: "The Arrears", at: [972, 24], anchor: "end" },
      { name: "Quiet Shelf", at: [30, 614], anchor: "start" },
      { name: "Inkfall", at: [974, 614], anchor: "end" },
    ],
    plots: toPlots(centre, [
      ["tithe-mine", [[28, 42], topA, hubNw, leftA], [214, 118], [nw, hubNw]],
      ["candle-dock", [topA, top, n, nw, hubNw], [446, 120], [n, [495, 160]]],
      ["wick-relay", [leftA, hubNw, nw, w, left], [346, 252], [w]],
      ["overdue-mine", [top, topB, hubNe, ne, n], [554, 124], [n, [495, 160]]],
      ["lien-refinery", [topB, [972, 40], rightB, hubNe], [790, 116], [ne, hubNe]],
      ["forfeit-dock", [hubNe, rightB, right, e, ne], [654, 254], [e]],
      ["hush-relay", [left, w, sw, hubSw, leftC], [346, 374], [w]],
      ["murmur-mine", [leftC, hubSw, bottomC, [30, 588]], [214, 514], [sw, hubSw]],
      ["stillwater-refinery", [hubSw, sw, s, bottom, bottomC], [446, 516], [s, [507, 470]]],
      ["redline-dock", [e, right, rightD, hubSe, se], [654, 372], [e]],
      ["blotter-mine", [hubSe, rightD, [974, 584], bottomD], [790, 514], [se, hubSe]],
      ["seal-refinery", [se, hubSe, bottomD, bottom, s], [554, 514], [s, [507, 470]]],
    ]),
  };
}

function buildTall(): ChartLayout {
  const centre: Point = [180, 318];
  const [n, ne, e, se, s, sw, w, nw]: Point[] = [
    [180, 272], [214, 285], [227, 318], [214, 351], [180, 364], [146, 351], [133, 318], [146, 285],
  ];
  const [top, right, bottom, left]: Point[] = [[184, 30], [356, 312], [176, 606], [4, 322]];
  const [a1, a2, b1, b2]: Point[] = [[4, 124], [4, 214], [356, 110], [356, 204]];
  const [c1, c2, d1, d2]: Point[] = [[4, 424], [4, 516], [356, 430], [356, 524]];
  const [up1, up2, up3, up4]: Point[] = [[183, 114], [181, 200], [183, 120], [181, 208]];
  const [dn1, dn2, dn3, dn4]: Point[] = [[179, 432], [178, 522], [179, 424], [178, 514]];
  return {
    width: 360,
    height: 636,
    markRadius: 21,
    station: [n, ne, e, se, s, sw, w, nw],
    stationRadius: 50,
    stationCentre: centre,
    borders: [[n, top], [e, right], [s, bottom], [w, left]],
    titles: [
      { name: "Tallow Reach", at: [6, 18], anchor: "start" },
      { name: "The Arrears", at: [354, 18], anchor: "end" },
      { name: "Quiet Shelf", at: [6, 628], anchor: "start" },
      { name: "Inkfall", at: [354, 628], anchor: "end" },
    ],
    plots: toPlots(centre, [
      ["tithe-mine", [[6, 36], top, up1, a1], [150, 76], [n, [183, 84]]],
      ["candle-dock", [a1, up1, up2, a2], [150, 162], [n, [182, 170]]],
      ["wick-relay", [a2, up2, n, nw, w, left], [148, 240], [n, [181, 250]]],
      ["overdue-mine", [top, [354, 34], b1, up3], [211, 76], [n, [183, 84]]],
      ["lien-refinery", [up3, b1, b2, up4], [211, 162], [n, [182, 170]]],
      ["forfeit-dock", [up4, b2, right, e, ne, n], [212, 240], [n, [181, 250]]],
      ["hush-relay", [left, w, sw, s, dn1, c1], [148, 398], [s, [180, 386]]],
      ["murmur-mine", [c1, dn1, dn2, c2], [150, 478], [s, [179, 466]]],
      ["stillwater-refinery", [c2, dn2, bottom, [8, 602]], [150, 562], [s, [177, 554]]],
      ["redline-dock", [e, right, d1, dn3, s, se], [212, 398], [s, [180, 386]]],
      ["blotter-mine", [dn3, d1, d2, dn4], [211, 478], [s, [179, 466]]],
      ["seal-refinery", [dn4, d2, [352, 604], bottom], [211, 562], [s, [177, 554]]],
    ]),
  };
}

export const WIDE_CHART = buildWide();
export const TALL_CHART = buildTall();

export function toPointList(points: readonly Point[]): string {
  return points.map((point) => point.join(",")).join(" ");
}

/** The spot `progress` (0 to 1) of the way along a line. */
export function pointAlong(points: readonly Point[], progress: number): Point {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let left = Math.min(1, Math.max(0, progress)) * total;
  for (const [i, length] of lengths.entries()) {
    if (left <= length && length > 0) {
      const share = left / length;
      const [from, to] = [points[i], points[i + 1]];
      return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    }
    left -= length;
  }
  return points[points.length - 1];
}
