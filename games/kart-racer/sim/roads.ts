import { type Rng, randRange } from "@gamerr/kit";

export type RoadId = "saddlePass" | "saltCoast" | "lanternValley";

/** Distance between two samples of a road. */
export const GAP = 2;
/** Soft ground on each side, before the wall. */
export const VERGE = 3;
/** Way before the start line and after the finish. */
export const BEFORE = 90;
export const AFTER = 260;
/** No bend is tighter than this, measured in the middle of the road. */
export const MIN_RADIUS = 120;

export interface Road {
  /** A key in the `roads` texts. */
  id: RoadId;
  /** From the start line to the finish. */
  length: number;
  /** Where each gate stands. The last one is the finish. */
  gates: number[];
  /** Everyone leaves the ground here. */
  leaps: number[];
  /** Samples every `GAP` units, beginning `BEFORE` units before the start line. */
  bend: number[];
  /** Half the width of the road. */
  half: number[];
  x: number[];
  y: number[];
  z: number[];
  /** Heading of the road. 0 is along +x. */
  angle: number[];
}

/** Length, turn in degrees (positive is right), half width, and the climb in units per 100. */
type Piece = readonly [length: number, turn: number, half: number, climb: number];

function build(id: RoadId, pieces: readonly Piece[], leaps: readonly number[]): Road {
  const all: Piece[] = [[BEFORE + 60, 0, 10, 0], ...pieces, [AFTER + 40, 0, 10, -1]];
  const raw: { bend: number; half: number; climb: number }[] = [];
  for (const [length, turn, half, climb] of all) {
    const count = Math.round(length / GAP);
    const bend = ((turn / 180) * Math.PI) / (count * GAP);
    for (let i = 0; i < count; i++) raw.push({ bend, half, climb: climb / 100 });
  }
  const smooth = (key: "bend" | "half" | "climb", reach: number) =>
    raw.map((_, i) => {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += raw[Math.min(raw.length - 1, Math.max(0, i + k))]?.[key] as number;
      return sum / (reach * 2 + 1);
    });
  const bend = smooth("bend", 12);
  const half = smooth("half", 10);
  const climb = smooth("climb", 20);
  const x = [0];
  const y = [0];
  const z = [0];
  const angle = [0];
  for (let i = 1; i < raw.length; i++) {
    const a = (angle[i - 1] as number) + (bend[i - 1] as number) * GAP;
    angle.push(a);
    x.push((x[i - 1] as number) + Math.cos(a) * GAP);
    z.push((z[i - 1] as number) + Math.sin(a) * GAP);
    y.push((y[i - 1] as number) + (climb[i - 1] as number) * GAP);
  }
  const length = raw.length * GAP - BEFORE - AFTER;
  const gates = [0.17, 0.34, 0.5, 0.67, 0.84, 1].map((share) => Math.round(length * share));
  return { id, length, gates, leaps: [...leaps], bend, half, x, y, z, angle };
}

/** Value of a sampled list at a distance from the start line. */
export function sample(list: readonly number[], s: number): number {
  const at = Math.max(0, Math.min(list.length - 1.001, (s + BEFORE) / GAP));
  const i = Math.floor(at);
  const a = list[i] as number;
  return a + ((list[i + 1] as number) - a) * (at - i);
}

/** Obstacles for one stage, the same for everyone. Gates, leaps and narrow parts stay clear. */
export function placeObstacles(road: Road, rng: Rng): { s: number; d: number }[] {
  const out: { s: number; d: number }[] = [];
  for (let s = 170; s < road.length - 60; s += randRange(rng, 55, 105)) {
    const clear =
      road.gates.every((g) => s < g - 45 || s > g + 25) && road.leaps.every((l) => s < l - 40 || s > l + 70);
    const half = sample(road.half, s);
    if (clear && half > 7) out.push({ s, d: randRange(rng, -1, 1) * (half - 1.5) });
  }
  return out;
}

export const ROADS: readonly Road[] = [
  build(
    "saddlePass",
    [
      [160, 40, 10, -3],
      [190, -78, 10, -6],
      [90, 0, 6.5, -2],
      [200, 84, 10, -7],
      [150, 0, 11, 2],
      [180, -68, 9, -7],
      [140, 54, 9, -5],
      [110, 0, 6.5, -1],
      [220, -89, 10, -7],
      [160, 0, 11, 3],
      [190, 76, 10, -8],
      [150, -59, 9, -6],
      [90, 0, 6.5, -2],
      [210, 81, 10, -6],
      [170, -40, 11, -4],
      [210, 0, 11, -5],
    ],
    [760, 1550],
  ),
  build(
    "saltCoast",
    [
      [220, -54, 11, -1],
      [150, 61, 10, 2],
      [130, 0, 6.5, 1],
      [240, 94, 10, -4],
      [160, -70, 9, -2],
      [170, 0, 11, 2],
      [200, -81, 10, -4],
      [150, 65, 9, 1],
      [120, 0, 6.5, 0],
      [170, -68, 10, -2],
      [230, 89, 11, -3],
      [160, 0, 11, 2],
      [180, -70, 9, -3],
      [160, 54, 10, -1],
      [250, 0, 11, -2],
    ],
    [1010, 2040],
  ),
  build(
    "lanternValley",
    [
      [140, 0, 10, -2],
      [200, 81, 10, -5],
      [160, -68, 9, -3],
      [160, -62, 9, -4],
      [150, 0, 11, 2],
      [130, 54, 6.5, -2],
      [210, 84, 10, -5],
      [190, -78, 10, -4],
      [170, 0, 11, 3],
      [190, -76, 9, -6],
      [120, 0, 6.5, -1],
      [210, 86, 10, -5],
      [160, -59, 10, -3],
      [180, 54, 9, -4],
      [220, 0, 11, -3],
    ],
    [770, 1450],
  ),
];
