import { TAU } from "@gamerr/kit";

/** One slice of wood. `angle` is its turn in radians. */
export interface Disc {
  x: number;
  y: number;
  r: number;
  angle: number;
}

export type TargetId = "oldOak" | "slowTurn" | "theSwing" | "threeStumps" | "millWheel";

export interface Target {
  /** A key in the `targets` texts. */
  id: TargetId;
  /** Every slice of one target has the same size. */
  radius: number;
  /** Where the slices are after `t` seconds. Always the same number of them. */
  at(t: number): Disc[];
}

const ROPE = 8.5;

/** In playing order. The last one is the finale. */
export const TARGETS: readonly Target[] = [
  { id: "oldOak", radius: 3.3, at: () => [{ x: 0, y: 0, r: 3.3, angle: 0 }] },
  {
    id: "slowTurn",
    radius: 3.2,
    at: (t) => [{ x: 0, y: 0, r: 3.2, angle: t * 0.55 }],
  },
  {
    id: "theSwing",
    radius: 2.5,
    at(t) {
      const angle = 0.42 * Math.sin(t * 1.05);
      return [{ x: ROPE * Math.sin(angle), y: ROPE * (1 - Math.cos(angle)) - 0.5, r: 2.5, angle }];
    },
  },
  {
    id: "threeStumps",
    radius: 1.7,
    at: (t) => [-1, 0, 1].map((i) => ({ x: i * 4.4, y: 1.4 * Math.sin(t * 0.8 + i * 2.1), r: 1.7, angle: i * 0.7 })),
  },
  {
    id: "millWheel",
    radius: 1.5,
    at: (t) =>
      [0, 1, 2, 3].map((i) => {
        const angle = t * 0.5 + (i * TAU) / 4;
        return { x: Math.cos(angle) * 2.35, y: Math.sin(angle) * 2.35, r: 1.5, angle };
      }),
  },
];

export const OLD_OAK = 0;
export const MILL_WHEEL = TARGETS.length - 1;
