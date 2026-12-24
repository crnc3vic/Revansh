export interface Ledge {
  x: number;
  y: number;
  /** Half the width. */
  half: number;
  /** A house has walls that go down to the street. A plank can be jumped through from below. */
  kind: "house" | "plank";
}

export interface Vent {
  x: number;
  y: number;
  /** How far the warm air reaches. */
  height: number;
}

export type RoofId = "bakeryRow" | "theGap" | "clockTower";

export interface Roof {
  /** A key in the `roofs` texts. */
  id: RoofId;
  ledges: readonly Ledge[];
  vents: readonly Vent[];
}

/** Every roof is the same from the left and from the right. */
export const ROOFS: readonly Roof[] = [
  {
    id: "bakeryRow",
    ledges: [
      { x: 0, y: 0, half: 12, kind: "house" },
      { x: -7.5, y: 4.6, half: 3, kind: "plank" },
      { x: 7.5, y: 4.6, half: 3, kind: "plank" },
      { x: 0, y: 8.8, half: 3, kind: "plank" },
    ],
    vents: [
      { x: -16, y: -5, height: 13 },
      { x: 16, y: -5, height: 13 },
    ],
  },
  {
    id: "theGap",
    ledges: [
      { x: -9.2, y: 0, half: 5.6, kind: "house" },
      { x: 9.2, y: 0, half: 5.6, kind: "house" },
      { x: 0, y: 4.4, half: 3.6, kind: "plank" },
      { x: -10.5, y: 8.4, half: 2.6, kind: "plank" },
      { x: 10.5, y: 8.4, half: 2.6, kind: "plank" },
    ],
    vents: [{ x: 0, y: -6, height: 9.5 }],
  },
  {
    id: "clockTower",
    ledges: [
      { x: 0, y: 1.4, half: 6, kind: "house" },
      { x: -12.6, y: 0, half: 2.9, kind: "house" },
      { x: 12.6, y: 0, half: 2.9, kind: "house" },
      { x: -7, y: 6, half: 2.6, kind: "plank" },
      { x: 7, y: 6, half: 2.6, kind: "plank" },
    ],
    vents: [
      { x: -18.6, y: -5, height: 12 },
      { x: 18.6, y: -5, height: 12 },
    ],
  },
];
