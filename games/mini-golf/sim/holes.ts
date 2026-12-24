import { TAU } from "@gamerr/kit";
import { RULES } from "./rules.ts";

export type Point = readonly [x: number, z: number];

export interface Spot {
  x: number;
  z: number;
}

export interface Disc extends Spot {
  r: number;
}

/** A wooden ruler that lies on the felt. */
export interface Ruler extends Spot {
  length: number;
  angle: number;
}

/** A rectangle of felt that is creased, so that everything on it rolls towards `push`. */
export interface Crease extends Spot {
  width: number;
  depth: number;
  push: Point;
}

/** A zip carries balls along `angle`. */
export interface Zip extends Spot {
  length: number;
  angle: number;
}

/** Two pockets that are joined under the felt. A ball leaves the second one along `angle`. */
export interface Pocket {
  from: Spot;
  to: Spot & { angle: number };
}

/** A ruler on a pin that turns `speed` radians a second. */
export interface Spinner extends Spot {
  half: number;
  speed: number;
}

/** A spool of thread that slides between two places. */
export interface Slider {
  from: Point;
  to: Point;
  r: number;
  seconds: number;
}

export type HoleId =
  | "buttonhole"
  | "dogEar"
  | "rulerOfAll"
  | "teaBreak"
  | "zipLine"
  | "deepPockets"
  | "theCrease"
  | "spoolParty"
  | "theLastStitch"
  | "playoff";

interface Plan {
  /** A key in the `holes` texts. */
  id: HoleId;
  felt: string;
  outline: readonly Point[];
  tee: Spot & { angle: number };
  cup: Spot;
  gold?: Spot;
  rulers?: readonly Ruler[];
  buttons?: readonly Disc[];
  tea?: readonly Disc[];
  wool?: readonly Disc[];
  creases?: readonly Crease[];
  zips?: readonly Zip[];
  pockets?: readonly Pocket[];
  spinners?: readonly Spinner[];
  sliders?: readonly Slider[];
}

export interface Hole extends Required<Omit<Plan, "gold">> {
  gold: Spot | null;
  /** Walls as x1, z1, x2, z2. */
  walls: readonly (readonly [number, number, number, number])[];
}

export const RULER_WIDTH = 0.9;

const box = (left: number, top: number, right: number, bottom: number): Point[] => [
  [left, top],
  [right, top],
  [right, bottom],
  [left, bottom],
];

/** Easy ones first. A match opens with one of the first two and ends with the last one. */
export const HOLES: readonly Hole[] = [
  make({
    id: "buttonhole",
    felt: "#639678",
    outline: box(-19, -6, 19, 6),
    tee: { x: -15.5, z: 0, angle: 0 },
    cup: { x: 15, z: 0 },
    gold: { x: 6, z: -4.2 },
    buttons: [
      { x: -2, z: -2.6, r: 1.25 },
      { x: -2, z: 2.6, r: 1.25 },
      { x: 7, z: 0, r: 1.25 },
    ],
  }),
  make({
    id: "dogEar",
    felt: "#5b7bab",
    outline: [
      [-19.5, 1.5],
      [10, 1.5],
      [10, -9],
      [19, -9],
      [19, 3],
      [13, 9],
      [-19.5, 9],
    ],
    tee: { x: -16, z: 5.2, angle: 0 },
    cup: { x: 14.5, z: -5.8 },
    gold: { x: 5, z: 7.6 },
    wool: [{ x: 1, z: 3, r: 1.9 }],
  }),
  make({
    id: "rulerOfAll",
    felt: "#8468a6",
    outline: box(-19, -7.5, 19, 7.5),
    tee: { x: -15.5, z: 0, angle: 0 },
    cup: { x: 14.5, z: 0 },
    gold: { x: 1, z: -6 },
    spinners: [{ x: 1, z: 0, half: 4.6, speed: 1.5 }],
    wool: [
      { x: 9.5, z: 5, r: 1.8 },
      { x: 9.5, z: -5, r: 1.8 },
    ],
  }),
  make({
    id: "teaBreak",
    felt: "#b9955c",
    outline: box(-19.5, -9, 19.5, 9),
    tee: { x: -16, z: 4, angle: 0 },
    cup: { x: 15.5, z: -5 },
    gold: { x: 10.5, z: 6.8 },
    tea: [
      { x: -5, z: -5.2, r: 3.4 },
      { x: -2.6, z: -2.6, r: 2.6 },
      { x: 5, z: 3.4, r: 3.3 },
      { x: 7.4, z: 0.9, r: 2.4 },
    ],
  }),
  make({
    id: "zipLine",
    felt: "#4d8e92",
    outline: box(-19.5, -9.5, 19.5, 9.5),
    tee: { x: -16.5, z: -6.57, angle: 0 },
    cup: { x: 15.5, z: 6.5 },
    gold: { x: 17.4, z: -0.4 },
    rulers: [
      { x: -5, z: -3.2, length: 29, angle: 0 },
      { x: 5, z: 3.2, length: 29, angle: 0 },
    ],
    zips: [
      { x: -1, z: -6.4, length: 12, angle: 0 },
      { x: 1, z: 0, length: 12, angle: Math.PI },
    ],
  }),
  make({
    id: "deepPockets",
    felt: "#5a69a0",
    outline: box(-19.5, -9, 19.5, 9),
    tee: { x: -16, z: 5, angle: 0 },
    cup: { x: -15, z: -4.8 },
    gold: { x: 17, z: 0 },
    rulers: [{ x: -3.5, z: 0, length: 32, angle: 0 }],
    pockets: [{ from: { x: 3, z: 6.8 }, to: { x: -2, z: -4.8, angle: Math.PI } }],
    buttons: [{ x: 9, z: -4.6, r: 1.25 }],
  }),
  make({
    id: "theCrease",
    felt: "#b3705a",
    outline: box(-19.5, -8.5, 19.5, 8.5),
    tee: { x: -16, z: -2, angle: 0 },
    cup: { x: 15.5, z: -5 },
    gold: { x: 2, z: 7.2 },
    rulers: [{ x: 11, z: -3, length: 10, angle: Math.PI / 2 }],
    creases: [{ x: -0.5, z: 0, width: 17, depth: 17, push: [0, 5] }],
    wool: [{ x: 14, z: 6, r: 2 }],
  }),
  make({
    id: "spoolParty",
    felt: "#87924f",
    outline: [
      [-19.5, -5],
      [-9, -5],
      [-4, -9],
      [12, -9],
      [19.5, -4],
      [19.5, 4],
      [12, 9],
      [-4, 9],
      [-9, 5],
      [-19.5, 5],
    ],
    tee: { x: -16, z: 0, angle: 0 },
    cup: { x: 15.5, z: 0 },
    gold: { x: 4, z: 0 },
    sliders: [
      { from: [-2, -6.6], to: [-2, 6.6], r: 1.5, seconds: 5 },
      { from: [9, 6.6], to: [9, -6.6], r: 1.5, seconds: 5 },
    ],
    buttons: [
      { x: 4, z: -4.4, r: 1.2 },
      { x: 4, z: 4.4, r: 1.2 },
      { x: 12.6, z: 0, r: 1.2 },
    ],
  }),
  make({
    id: "theLastStitch",
    felt: "#93588f",
    outline: [
      [-19.5, -4.5],
      [-7, -4.5],
      [-3, -9],
      [19.5, -9],
      [19.5, 9],
      [-3, 9],
      [-7, 4.5],
      [-19.5, 4.5],
    ],
    tee: { x: -16, z: 0, angle: 0 },
    cup: { x: 13.8, z: 0 },
    gold: { x: 7.2, z: 7 },
    spinners: [{ x: -1, z: 0, half: 3.6, speed: -1.7 }],
    // A moat around the cup with a gate at the front and one at the back.
    tea: [62, 78, 94, 110, 126, 142]
      .flatMap((d) => [d, -d])
      .map((d) => ({
        x: 13.8 + Math.cos((d / 360) * TAU) * 4.7,
        z: Math.sin((d / 360) * TAU) * 4.7,
        r: 1.35,
      })),
  }),
];

/** Short and plain. Only players who are tied for first place play it. */
export const PLAYOFF: Hole = make({
  id: "playoff",
  felt: "#93588f",
  outline: box(-13, -6, 13, 6),
  tee: { x: -9.5, z: 0, angle: 0 },
  cup: { x: 9.5, z: 0 },
  buttons: [{ x: 1, z: 0, r: 1.25 }],
});

function make(plan: Plan): Hole {
  const outline = rounded(plan.outline, 1.6);
  const rulers = plan.rulers ?? [];
  const polygons = [outline, ...rulers.map(rulerCorners)];
  return {
    rulers,
    buttons: [],
    tea: [],
    wool: [],
    creases: [],
    zips: [],
    pockets: [],
    spinners: [],
    sliders: [],
    ...plan,
    gold: plan.gold ?? null,
    outline,
    walls: polygons.flatMap((points) =>
      points.map(([x, z], i) => {
        const [x2, z2] = points[(i + 1) % points.length] as Point;
        return [x, z, x2, z2] as const;
      }),
    ),
  };
}

export function rulerCorners({ x, z, length, angle }: Ruler): Point[] {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return box(-length / 2, -RULER_WIDTH / 2, length / 2, RULER_WIDTH / 2).map(([u, v]) => [
    x + u * c - v * s,
    z + u * s + v * c,
  ]);
}

/** Replaces every corner by a short curve. */
function rounded(points: readonly Point[], radius: number): Point[] {
  return points.flatMap((corner, i): Point[] => {
    const before = points[(i + points.length - 1) % points.length] as Point;
    const after = points[(i + 1) % points.length] as Point;
    const towards = (to: Point): Point => {
      const d = Math.hypot(to[0] - corner[0], to[1] - corner[1]);
      const k = Math.min(radius, d / 2.2) / d;
      return [corner[0] + (to[0] - corner[0]) * k, corner[1] + (to[1] - corner[1]) * k];
    };
    const [a, b] = [towards(before), towards(after)];
    return [0, 0.25, 0.5, 0.75, 1].map((t): Point => {
      const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      return [a[0] * p + corner[0] * q + b[0] * r, a[1] * p + corner[1] * q + b[1] * r];
    });
  });
}

export function inside(outline: readonly Point[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, zi] = outline[i] as Point;
    const [xj, zj] = outline[j] as Point;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) odd = !odd;
  }
  return odd;
}

/** Nearest point of a line from `a` to `b`. */
export function nearest(x: number, z: number, ax: number, az: number, bx: number, bz: number): Spot {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return { x: ax + dx * t, z: az + dz * t };
}

/** Where a spool is and how fast it moves. */
export function sliderAt({ from, to, seconds }: Slider, time: number): Spot & { vx: number; vz: number } {
  const w = TAU / seconds;
  const t = (1 - Math.cos(time * w)) / 2;
  const v = (Math.sin(time * w) * w) / 2;
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  return { x: from[0] + dx * t, z: from[1] + dz * t, vx: dx * v, vz: dz * v };
}

/** Angle of a turning ruler. It starts across the way. */
export const spinnerAngle = ({ speed }: Spinner, time: number) => Math.PI / 2 + speed * time;

/** Place `i` on the tee, with `wide` balls side by side. The next row stands behind them. */
export function teeSpot(hole: Hole, i: number, count: number, wide: number): Spot {
  const row = Math.floor(i / wide);
  const inRow = Math.min(wide, count - row * wide);
  const across = ((i % wide) - (inRow - 1) / 2) * 1.5;
  const { x, z, angle } = hole.tee;
  return {
    x: x - Math.cos(angle) * row * 1.6 - Math.sin(angle) * across,
    z: z - Math.sin(angle) * row * 1.6 + Math.cos(angle) * across,
  };
}

/** True when a ball may lie here: on the felt, clear of walls, buttons, pins and tea. */
export function isOpen(hole: Hole, x: number, z: number, spare = 0.12): boolean {
  const gap = RULES.ball + spare;
  if (!inside(hole.outline, x, z)) return false;
  for (const [ax, az, bx, bz] of hole.walls) {
    const p = nearest(x, z, ax, az, bx, bz);
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < gap * gap) return false;
  }
  for (const b of hole.buttons) if (Math.hypot(b.x - x, b.z - z) < b.r + gap) return false;
  for (const t of hole.tea) if (Math.hypot(t.x - x, t.z - z) < t.r + spare * 3) return false;
  return true;
}
