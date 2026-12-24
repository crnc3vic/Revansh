import type { Text } from "../text/en.ts";

export type Point = readonly [x: number, y: number];

export interface Piece {
  /** A key in the `pieces` texts. */
  id: keyof Text["pieces"];
  /** Corners against the clock, around the centre of mass. */
  corners: Point[];
  mass: number;
  inertia: number;
  radius: number;
  /** Quarter turns that look different. */
  turns: number;
}

const box = (w: number, h: number): Point[] => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, h / 2],
  [-w / 2, h / 2],
];

/** Moves the corners around the centre of mass and works out how heavy the piece is. */
export function shape(id: Piece["id"], raw: readonly Point[], turns: number): Piece {
  let area = 0;
  let cx = 0;
  let cy = 0;
  raw.forEach(([x, y], i) => {
    const [nx, ny] = raw[(i + 1) % raw.length] as Point;
    const cross = x * ny - nx * y;
    area += cross / 2;
    cx += ((x + nx) * cross) / 6;
    cy += ((y + ny) * cross) / 6;
  });
  const corners = raw.map(([x, y]): Point => [x - cx / area, y - cy / area]);
  let inertia = 0;
  corners.forEach(([x, y], i) => {
    const [nx, ny] = corners[(i + 1) % corners.length] as Point;
    inertia += ((x * ny - nx * y) * (x * x + x * nx + nx * nx + y * y + y * ny + ny * ny)) / 12;
  });
  return { id, corners, mass: area, inertia, radius: Math.max(...corners.map(([x, y]) => Math.hypot(x, y))), turns };
}

const CUT = 0.62;

export const PIECES: readonly Piece[] = [
  shape("suitcase", box(2.4, 1.6), 2),
  shape("trunk", box(2, 2), 1),
  shape("skis", box(4.6, 0.9), 2),
  shape(
    "hats",
    [
      [-1 + CUT, -1],
      [1 - CUT, -1],
      [1, -1 + CUT],
      [1, 1 - CUT],
      [1 - CUT, 1],
      [-1 + CUT, 1],
      [-1, 1 - CUT],
      [-1, -1 + CUT],
    ],
    1,
  ),
  shape("briefcase", box(1.7, 1.15), 2),
  shape(
    "doctor",
    [
      [-1.4, 0],
      [1.4, 0],
      [0.8, 1.6],
      [-0.8, 1.6],
    ],
    4,
  ),
  shape(
    "cello",
    [
      [-0.4, -0.85],
      [1.7, -0.85],
      [1.95, -0.45],
      [1.95, 0.45],
      [1.7, 0.85],
      [-0.4, 0.85],
      [-1.65, 0.4],
      [-1.65, -0.4],
    ],
    4,
  ),
];

/** One round of the belt. Easy pieces come more often. */
export const BELT = [0, 0, 1, 2, 3, 4, 5, 6, 0, 1];
