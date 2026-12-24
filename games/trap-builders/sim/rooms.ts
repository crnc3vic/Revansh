import { WIDE } from "./rules.ts";

export type RoomId = "laundry" | "balcony" | "yard";

/** Left, bottom, width, height in cells. */
export type Box = readonly [number, number, number, number];

export interface Block {
  box: Box;
  /** What the view makes of it. */
  look: "washer" | "crate" | "ledge" | "planter" | "shed" | "wall" | "dresser";
}

export interface Room {
  id: RoomId;
  blocks: readonly Block[];
  /** Where socks wait. The row of start places runs from `x` over `w` at height `y`. */
  start: { x: number; y: number; w: number };
  /** The open drawer. */
  drawer: Box;
  /** Nothing can be built here and no hazard reaches in. */
  keep: readonly Box[];
}

const b = (look: Block["look"], ...box: [number, number, number, number]): Block => ({ look, box });

export const ROOMS: readonly Room[] = [
  {
    id: "laundry",
    blocks: [
      b("wall", 0, 0, 6, 2),
      b("washer", 9, 0, 3, 3),
      b("crate", 16, 0, 3, 2),
      b("washer", 22, 0, 3, 3),
      b("dresser", 28, 0, 4, 5),
    ],
    start: { x: 0.8, y: 2, w: 4 },
    drawer: [30, 5, 2, 2],
    keep: [
      [0, 2, 6, 4],
      [28, 5, 4, 4],
    ],
  },
  {
    id: "balcony",
    blocks: [
      b("wall", 0, 0, 6, 1),
      b("planter", 9, 0, 3, 3),
      b("ledge", 15, 4, 3, 1),
      b("planter", 14, 0, 5, 1),
      b("ledge", 21, 6, 3, 1),
      b("wall", 26, 0, 2, 5),
      b("dresser", 28, 0, 4, 8),
    ],
    start: { x: 0.8, y: 1, w: 4 },
    drawer: [30, 8, 2, 2],
    keep: [
      [0, 1, 6, 4],
      [28, 8, 4, 4],
    ],
  },
  {
    id: "yard",
    blocks: [
      b("shed", 0, 0, 5, 6),
      b("planter", 8, 0, 2, 4),
      b("crate", 13, 0, 6, 2),
      b("ledge", 22, 3, 2, 1),
      b("dresser", 27, 0, 5, 5),
    ],
    start: { x: 0.7, y: 6, w: 3.6 },
    drawer: [30, 5, 2, 2],
    keep: [
      [0, 6, 5, 4],
      [28, 5, 4, 4],
    ],
  },
];

const flipBox = ([x, y, w, h]: Box): Box => [WIDE - x - w, y, w, h];

const FLIPPED: readonly Room[] = ROOMS.map((r) => ({
  id: r.id,
  blocks: r.blocks.map((block) => ({ look: block.look, box: flipBox(block.box) })),
  start: { ...r.start, x: WIDE - r.start.x - r.start.w },
  drawer: flipBox(r.drawer),
  keep: r.keep.map(flipBox),
}));

export const roomAt = (index: number, flip: boolean): Room => (flip ? FLIPPED : ROOMS)[index] as Room;

export const touches = (a: Box, c: Box): boolean =>
  a[0] < c[0] + c[2] && c[0] < a[0] + a[2] && a[1] < c[1] + c[3] && c[1] < a[1] + a[3];
