import type { Kind } from "./index.ts";

/** Middle and half size. */
export interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface Stand extends Rect {
  gives: Kind;
  /** Which door, 0 to 2. */
  sign: number;
}

export interface BlockMap {
  id: "quay" | "canal" | "walls";
  /** In the order in which they are used. The rest are houses where people live already. */
  plots: Rect[];
  stands: Stand[];
  saw: Rect;
  /** Where a finished beam comes out. */
  sawOut: { x: number; z: number };
  walls: Rect[];
  /** Crabs stop at it. Things fall in. */
  water: Rect[];
  /** Planks over the water, only for the picture. */
  bridges: Rect[];
  /** Where water pipes burst. */
  pipes: { x: number; z: number }[];
  /** Where goats come in. */
  gates: { x: number; z: number }[];
  /** Where the ferry lands. */
  pier: number;
  starts: { x: number; z: number };
}

/** The block. The sea is behind `back`. */
export const FIELD = { left: -21, right: 21, back: -7.6, front: 10.6 } as const;

const plot = (x: number, z: number): Rect => ({ x, z, w: 2.6, d: 1.9 });
const stand = (gives: Kind, x: number, z: number, sign = -1): Stand => ({
  gives,
  sign,
  x,
  z,
  w: gives === "door" ? 0.85 : 1.5,
  d: gives === "door" ? 0.7 : 1,
});
const doors = (x: number, z: number) => [0, 1, 2].map((sign) => stand("door", x + (sign - 1) * 2.4, z, sign));

export const MAPS: readonly BlockMap[] = [
  {
    id: "quay",
    plots: [plot(-5.6, -4.6), plot(5.6, -4.6), plot(-15.6, -4.6), plot(15.6, -4.6), plot(-10, 2.6), plot(10, 2.6)],
    stands: [
      stand("stone", -17.5, 8.8),
      stand("log", -10, 8.8),
      stand("tiles", 17.5, 8.8),
      stand("bucket", 0, 1.4),
      ...doors(9.6, 8.9),
    ],
    saw: { x: -3, z: 8.8, w: 1.9, d: 0.9 },
    sawOut: { x: 1.2, z: 8.6 },
    walls: [],
    water: [],
    bridges: [],
    pipes: [
      { x: -14.5, z: 5.8 },
      { x: 4.5, z: 5.6 },
      { x: 0, z: -2 },
    ],
    gates: [
      { x: -20, z: 0 },
      { x: 20, z: 0 },
    ],
    pier: 0,
    starts: { x: 0, z: 5 },
  },
  {
    id: "canal",
    plots: [plot(-7, -4.6), plot(7, -4.6), plot(16, -4.6), plot(-16, -4.6), plot(11.5, 2.6), plot(-11.5, 2.6)],
    stands: [
      stand("stone", -18, 8.8),
      stand("tiles", -4.4, 8.8),
      stand("log", 16.5, 8.8),
      stand("bucket", 4.6, 1.6),
      ...doors(-11.2, 8.9),
    ],
    saw: { x: 9.5, z: 8.8, w: 1.9, d: 0.9 },
    sawOut: { x: 5.4, z: 8.6 },
    walls: [],
    water: [
      { x: 0, z: -6.4, w: 1.4, d: 3 },
      { x: 0, z: 2.7, w: 1.4, d: 1.9 },
      { x: 0, z: 10, w: 1.4, d: 1.4 },
    ],
    bridges: [
      { x: 0, z: -1.3, w: 1.6, d: 2.1 },
      { x: 0, z: 6.6, w: 1.6, d: 2 },
    ],
    pipes: [
      { x: -5.5, z: 5 },
      { x: 14.5, z: 6 },
      { x: 4.2, z: -1 },
    ],
    gates: [
      { x: -20, z: -1.4 },
      { x: 20, z: -1 },
    ],
    pier: -11.5,
    starts: { x: -5, z: 1.5 },
  },
  {
    id: "walls",
    plots: [plot(-5.8, -4.8), plot(5.8, -4.8), plot(-17, 5.4), plot(17, 5.4), plot(-16.4, -4.8), plot(16.4, -4.8)],
    stands: [
      stand("stone", -7.6, 3.2),
      stand("log", 7.6, 3.2),
      stand("tiles", -7.6, 8.8),
      stand("bucket", 0, 2.6),
      ...doors(6.2, 9),
    ],
    saw: { x: 0, z: 9, w: 1.9, d: 0.9 },
    sawOut: { x: 0, z: 6.6 },
    walls: [
      { x: -7.6, z: -0.4, w: 3.6, d: 0.55 },
      { x: 7.6, z: -0.4, w: 3.6, d: 0.55 },
      { x: -10.8, z: 1.4, w: 0.55, d: 2.3 },
      { x: 10.8, z: 1.4, w: 0.55, d: 2.3 },
      { x: -10.8, z: 9.4, w: 0.55, d: 1.6 },
      { x: 10.8, z: 9.4, w: 0.55, d: 1.6 },
    ],
    water: [],
    bridges: [],
    pipes: [
      { x: 0, z: -1.6 },
      { x: -13.4, z: 1.5 },
      { x: 13.4, z: 1.5 },
    ],
    gates: [
      { x: -20, z: 0.6 },
      { x: 20, z: 0.6 },
    ],
    pier: 0,
    starts: { x: 0, z: 5.6 },
  },
];

/** Everything a crab walks around. */
export const solids = (map: BlockMap): readonly Rect[] => SOLIDS[MAPS.indexOf(map)]!;

const SOLIDS = MAPS.map((m) => [...m.plots, ...m.stands, m.saw, ...m.walls, ...m.water]);

/** Distance from a point to the edge of a rectangle, 0 inside. */
export const gap = (r: Rect, x: number, z: number): number =>
  Math.hypot(Math.max(0, Math.abs(x - r.x) - r.w), Math.max(0, Math.abs(z - r.z) - r.d));

export const inside = (r: Rect, x: number, z: number): boolean => Math.abs(x - r.x) < r.w && Math.abs(z - r.z) < r.d;

export const inWater = (map: BlockMap, x: number, z: number): boolean =>
  z < FIELD.back || map.water.some((r) => inside(r, x, z));

/** Moves a circle out of everything solid and back onto the block. */
export function keepOut(map: BlockMap, at: { x: number; z: number }, radius: number): void {
  for (let round = 0; round < 2; round++) {
    for (const r of solids(map)) {
      const dx = at.x - r.x;
      const dz = at.z - r.z;
      const px = r.w - Math.abs(dx);
      const pz = r.d - Math.abs(dz);
      if (px < -radius || pz < -radius) continue;
      if (px > 0 && pz > 0) {
        // Inside: leave by the nearest side.
        if (px < pz) at.x = r.x + (dx < 0 ? -1 : 1) * (r.w + radius);
        else at.z = r.z + (dz < 0 ? -1 : 1) * (r.d + radius);
        continue;
      }
      const nx = dx - Math.max(-r.w, Math.min(r.w, dx));
      const nz = dz - Math.max(-r.d, Math.min(r.d, dz));
      const d = Math.hypot(nx, nz);
      if (d >= radius || d === 0) continue;
      at.x += (nx / d) * (radius - d);
      at.z += (nz / d) * (radius - d);
    }
    at.x = Math.max(FIELD.left + radius, Math.min(FIELD.right - radius, at.x));
    at.z = Math.max(FIELD.back + radius, Math.min(FIELD.front - radius, at.z));
  }
}
