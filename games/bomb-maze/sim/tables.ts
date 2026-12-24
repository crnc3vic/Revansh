import { type Rng, rand } from "@gamerr/kit";
import { RULES } from "./rules.ts";

export const COLS = 19;
export const ROWS = 11;
export const MID_C = 9;
export const MID_R = 5;

export const FLOOR = 0;
export const WALL = 1;
export const BOX = 2;
/** A box with a parcel inside. */
export const RIBBON = 3;
/** Fallen off the table. */
export const GONE = 4;

export const at = (c: number, r: number) => r * COLS + c;
export const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < COLS && r < ROWS;

/** Right, down, left, up. */
export const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

export type TableId = "backRoom" | "longCounter" | "townSquare";

export interface Table {
  /** A key in the `tables` texts. */
  id: TableId;
  /**
   * The top left quarter, including the middle row and column. The rest is its mirror image, so
   * all corners are equal. `#` wall, `+` perhaps a box, `.` always free.
   */
  quarter: readonly string[];
}

export const TABLES: readonly Table[] = [
  {
    id: "backRoom",
    quarter: [
      "..++++++..", //
      ".#+##+##+.",
      "+++#+++#++",
      "+#+++#++#+",
      ".##+##+#++",
      "..++++++++",
    ],
  },
  {
    id: "longCounter",
    quarter: [
      "..++++++..", //
      ".###+###+.",
      "++++++++++",
      "+##+####+#",
      ".++++++++.",
      "..##+##+++",
    ],
  },
  {
    id: "townSquare",
    quarter: [
      "..++++++..", //
      ".#+#+##+#.",
      "++++++++++",
      "+#+#+##+..",
      ".#+++#+...",
      "..+#+++...",
    ],
  },
];

/** Four corners first, then the middles of the sides. */
export const SPAWNS: readonly (readonly [number, number])[] = [
  [0, 0],
  [18, 10],
  [18, 0],
  [0, 10],
  [9, 0],
  [9, 10],
  [0, 5],
  [18, 5],
];

/** Boxes and ribbons are drawn by lot for one quarter and mirrored. */
export function layTable(table: Table, rng: Rng, boxes: boolean): number[] {
  const cells = new Array<number>(COLS * ROWS).fill(FLOOR);
  for (let r = 0; r <= MID_R; r++) {
    for (let c = 0; c <= MID_C; c++) {
      const mark = table.quarter[r]?.[c];
      let kind = mark === "#" ? WALL : FLOOR;
      if (mark === "+" && boxes && rand(rng) < RULES.boxShare) kind = rand(rng) < RULES.ribbonShare ? RIBBON : BOX;
      for (const x of [c, COLS - 1 - c]) for (const y of [r, ROWS - 1 - r]) cells[at(x, y)] = kind;
    }
  }
  return cells;
}

/** Seconds after lights out at which a square falls. The middle square is the last. */
export function fallTime(c: number, r: number): number {
  const side = Math.min(c, COLS - 1 - c);
  const ring = Math.min(side, r, ROWS - 1 - r);
  const time = RULES.firstFall + ring * RULES.ringEvery;
  return ring < MID_R ? time : time + (side - MID_R) * RULES.lastRowEvery;
}
