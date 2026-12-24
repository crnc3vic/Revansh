import { angleTo } from "@gamerr/kit";

/** Room between the middle of the road and its edge. */
export const ROAD_HALF = 5;
/** Soft ground beside the road, before the paper wall. */
export const VERGE = 3;
/** No corner is tighter than this, measured in the middle of the road. */
export const MIN_RADIUS = 7;

export interface TrackLook {
  /** Paper layers from the lowest to the highest. */
  layers: string[];
  road: string;
  water: string;
  sky: string;
}

export type TrackId = "clayBay" | "pineLoop" | "nightShift";

export interface Track {
  /** A key in the `tracks` texts. */
  id: TrackId;
  look: TrackLook;
  /** Middle of the road, about one unit apart, as a closed loop in driving order. */
  x: number[];
  z: number[];
  /** Driving direction at each point. */
  angle: number[];
  length: number;
}

type Points = readonly (readonly [number, number])[];

/** Turns a few hand-placed points into a smooth, evenly spaced loop without tight kinks. */
function build(id: TrackId, points: Points, look: TrackLook): Track {
  const at = (i: number) => points[(i + points.length) % points.length] as readonly [number, number];
  let line: [number, number][] = [];
  for (let i = 0; i < points.length; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      line.push([curve(a[0], b[0], c[0], d[0], t), curve(a[1], b[1], c[1], d[1], t)]);
    }
  }
  line = space(line);
  for (let round = 0; round < 400 && tightest(line) < MIN_RADIUS; round++) line = space(relax(line));
  const x = line.map((p) => p[0]);
  const z = line.map((p) => p[1]);
  const count = line.length;
  const angle = line.map((_, i) => {
    const before = (i - 1 + count) % count;
    const after = (i + 1) % count;
    return Math.atan2((z[after] as number) - (z[before] as number), (x[after] as number) - (x[before] as number));
  });
  return { id, look, x, z, angle, length: count };
}

type Line = [number, number][];

function next(line: Line, i: number): [number, number] {
  return line[(i + 1) % line.length] as [number, number];
}

function previous(line: Line, i: number): [number, number] {
  return line[(i - 1 + line.length) % line.length] as [number, number];
}

/** Spreads points evenly along a closed line, about one unit apart. */
function space(line: Line): Line {
  const steps = line.map((p, i) => Math.hypot(next(line, i)[0] - p[0], next(line, i)[1] - p[1]));
  const length = steps.reduce((sum, d) => sum + d, 0);
  const count = Math.round(length);
  const out: Line = [];
  let walked = 0;
  line.forEach((p, i) => {
    const step = steps[i] as number;
    const q = next(line, i);
    while (out.length < count && (out.length * length) / count < walked + step) {
      const t = ((out.length * length) / count - walked) / step;
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
    walked += step;
  });
  return out;
}

/** Moves each point a little towards its neighbours, most where the line bends most. */
function relax(line: Line): Line {
  return line.map((p, i) => {
    const a = previous(line, i);
    const b = next(line, i);
    return [p[0] * 0.5 + (a[0] + b[0]) * 0.25, p[1] * 0.5 + (a[1] + b[1]) * 0.25];
  });
}

/** Radius of the sharpest corner. */
export function tightest(line: readonly (readonly [number, number])[]): number {
  let most = 0;
  line.forEach((p, i) => {
    const a = line[(i - 3 + line.length) % line.length] as readonly [number, number];
    const b = line[(i + 3) % line.length] as readonly [number, number];
    const turn = angleTo(Math.atan2(p[1] - a[1], p[0] - a[0]), Math.atan2(b[1] - p[1], b[0] - p[0]));
    most = Math.max(most, Math.abs(turn) / 3);
  });
  return 1 / most;
}

function curve(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

export const TRACKS: readonly Track[] = [
  build(
    "clayBay",
    [
      [-34, 19],
      [-8, 20],
      [16, 19],
      [38, 20],
      [45, 8],
      [36, -3],
      [20, -3],
      [15, -13],
      [26, -20],
      [14, -24],
      [-6, -21],
      [-14, -8],
      [-26, -4],
      [-33, -17],
      [-43, -15],
      [-46, 6],
    ],
    {
      layers: ["#e9c793", "#df9f63", "#cf7446", "#b04f38", "#87352f"],
      road: "#4a3f45",
      water: "#2f8f93",
      sky: "#f3d9ae",
    },
  ),
  build(
    "pineLoop",
    [
      [-20, 21],
      [8, 21],
      [22, 12],
      [36, 19],
      [46, 9],
      [42, -8],
      [44, -20],
      [26, -22],
      [16, -9],
      [2, -6],
      [-4, -20],
      [-22, -22],
      [-26, -7],
      [-42, -10],
      [-46, 6],
      [-36, 17],
    ],
    {
      layers: ["#cfd8a0", "#8fb36d", "#558b5c", "#2f6654", "#1d4447"],
      road: "#54463f",
      water: "#4aa6c4",
      sky: "#e8edc8",
    },
  ),
  build(
    "nightShift",
    [
      [-10, 20],
      [18, 21],
      [40, 20],
      [46, 6],
      [32, 1],
      [28, -10],
      [44, -16],
      [36, -23],
      [12, -22],
      [4, -8],
      [-10, -7],
      [-18, -21],
      [-38, -22],
      [-46, -10],
      [-30, -2],
      [-28, 8],
      [-44, 12],
      [-36, 21],
    ],
    {
      layers: ["#5b5f97", "#474a80", "#353768", "#282a52", "#1c1d3d"],
      road: "#a9a3c9",
      water: "#171833",
      sky: "#2a2b55",
    },
  ),
];
