import type { Point } from "./pieces.ts";

export type SiteId = "trolley" | "carts" | "shunter" | "scales";

/** Thickness of every base. Its top is at height 0. */
export const DECK = 0.7;
export const GAP = 2.4;

export interface Deck {
  x: number;
  half: number;
}

/** Flat parts of a base that is `half` wide on each side. Every base offers the same total width. */
export function decks(site: SiteId, half: number): Deck[] {
  if (site !== "carts") return [{ x: 0, half }];
  const each = half / 2 + 0.2;
  return [
    { x: -each - GAP / 2, half: each },
    { x: each + GAP / 2, half: each },
  ];
}

export const deckCorners = (half: number): Point[] => [
  [-half, -DECK / 2],
  [half, -DECK / 2],
  [half, DECK / 2],
  [-half, DECK / 2],
];

/**
 * The Shunter rolls this far to each side, once in this many seconds. It starts gently.
 * With this period it turns round just as the clock runs out, so it stops without a jolt.
 */
export const SHUNT = { reach: 1.6, seconds: 9.6, start: 3 };

export function shuntAt(time: number): number {
  return Math.sin((time / SHUNT.seconds) * Math.PI * 2) * SHUNT.reach * Math.min(1, time / SHUNT.start);
}

/** The Scales: stiffness for each unit of width, weight against turning, and the furthest tilt. */
export const SCALES = { stiffness: 1500, inertia: 260, tilt: 0.16 };
