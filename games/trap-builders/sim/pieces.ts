import { type Box, type Room, touches } from "./rooms.ts";
import { HIGH, RULES, WIDE } from "./rules.ts";

export type Kind =
  "board" | "basket" | "cushion" | "shelf" | "button" | "scissors" | "cactus" | "iron" | "pegs" | "dryer" | "moth";

/** A thing that somebody has put into the room. x and y are its lower left cell. */
export interface Piece {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  turn: number;
  /** Whose it is. A catch gives this seat points. */
  owner: number;
  round: number;
  /** How many socks it has caught so far. */
  caught: number;
}

interface KindRule {
  /** Size in cells before turning. */
  w: number;
  h: number;
  /** Different ways to turn it. */
  turns: number;
  solid?: true;
  hurts?: true;
}

export const KINDS: Record<Kind, KindRule> = {
  board: { w: 4, h: 1, turns: 2, solid: true },
  basket: { w: 2, h: 2, turns: 1, solid: true },
  cushion: { w: 3, h: 1, turns: 4, solid: true },
  shelf: { w: 3, h: 1, turns: 2 },
  button: { w: 1, h: 1, turns: 1 },
  scissors: { w: 1, h: 1, turns: 1 },
  cactus: { w: 1, h: 1, turns: 1, hurts: true },
  iron: { w: 2, h: 1, turns: 1, hurts: true },
  pegs: { w: 1, h: 1, turns: 4, solid: true, hurts: true },
  dryer: { w: 2, h: 2, turns: 2, solid: true, hurts: true },
  moth: { w: 1, h: 1, turns: 2, hurts: true },
};

export const HELPERS: readonly Kind[] = ["board", "basket", "cushion", "shelf", "button"];
export const HAZARDS: readonly Kind[] = ["cactus", "iron", "pegs", "dryer", "moth"];

/** Right, up, left, down: where a turned thing points. */
export const AIM: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export type Placed = Pick<Piece, "kind" | "x" | "y" | "turn">;

/** Width and height in cells after turning. */
export function sizeOf(kind: Kind, turn: number): [number, number] {
  const { w, h } = KINDS[kind];
  return turn % 2 === 1 && kind !== "dryer" ? [h, w] : [w, h];
}

export const bodyOf = (p: Placed): Box => [p.x, p.y, ...sizeOf(p.kind, p.turn)];

/** The side of a cushion that bounces: 0 up, 1 left, 2 down, 3 right. */
export const FACES: readonly (readonly [number, number])[] = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];

/** Everything that this thing passes through while it moves. */
export function sweepOf(p: Placed): Box {
  const [w, h] = sizeOf(p.kind, p.turn);
  if (p.kind === "shelf") {
    const t = RULES.shelfTravel;
    return p.turn % 2 === 0 ? [p.x, p.y, 3 + t, 1] : [p.x, p.y, 3, 1 + t];
  }
  if (p.kind === "moth") {
    const t = RULES.mothTravel;
    return p.turn % 2 === 0 ? [p.x - t / 2, p.y, 1 + t, 1] : [p.x, p.y - t / 2, 1, 1 + t];
  }
  return [p.x, p.y, w, h];
}

/** What every cell of the room is: 0 free, 1 solid, 2 to 5 a cushion that bounces to `FACES[value - 2]`. */
export type Cells = Uint8Array;

export function cellsOf(room: Room, pieces: readonly Placed[]): Cells {
  const cells = new Uint8Array(WIDE * HIGH);
  const fill = ([x, y, w, h]: Box, value: number) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cells[j * WIDE + i] = value;
  };
  for (const { box } of room.blocks) fill(box, 1);
  for (const p of pieces) if (KINDS[p.kind].solid) fill(bodyOf(p), p.kind === "cushion" ? 2 + p.turn : 1);
  return cells;
}

/** The value at a point. The walls of the house go up for ever, and blocks go down below the picture. */
export function cellAt(cells: Cells, x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  if (i < 0 || i >= WIDE) return 1;
  if (j >= HIGH) return 0;
  return cells[Math.max(0, j) * WIDE + i] as number;
}

const inside = ([x, y, w, h]: Box) => x >= 0 && y >= 0 && x + w <= WIDE && y + h <= HIGH;

/** The thing that scissors at this cell would cut. */
export const under = (pieces: readonly Piece[], x: number, y: number): Piece | undefined =>
  pieces.find((p) => touches(bodyOf(p), [x, y, 1, 1]));

/** Can this thing stand here? It needs room, keeps out of the start and the drawer, and never closes the way. */
export function fits(room: Room, pieces: readonly Piece[], p: Placed): boolean {
  const body = bodyOf(p);
  if (p.kind === "scissors") return under(pieces, p.x, p.y) !== undefined;
  const sweep = sweepOf(p);
  if (!inside(body) || !inside(sweep)) return false;
  if (room.keep.some((k) => touches(k, sweep))) return false;
  // Moths fly through things. Everything else needs its whole way free.
  const needs = p.kind === "moth" ? body : sweep;
  if (room.blocks.some((block) => touches(block.box, needs))) return false;
  if (pieces.some((q) => touches(q.kind === "moth" ? bodyOf(q) : sweepOf(q), needs))) return false;
  if (p.kind === "iron") {
    // It has to have somewhere to fall, and never onto socks that wait.
    if (room.blocks.some(({ box }) => touches(box, [p.x, p.y - 2, 2, 2]))) return false;
    if (room.keep.some(([x, , w]) => p.x < x + w && x < p.x + 2)) return false;
  }
  return !KINDS[p.kind].solid && p.kind !== "cactus" ? true : open(room, [...pieces, p]);
}

/** Is there still a way of free cells from the start to the drawer? */
export function open(room: Room, pieces: readonly Placed[]): boolean {
  const cells = cellsOf(room, pieces);
  for (const p of pieces) if (p.kind === "cactus") cells[p.y * WIDE + p.x] = 1;
  const goal = Math.floor(room.drawer[1]) * WIDE + Math.floor(room.drawer[0]);
  const stack = [room.start.y * WIDE + Math.floor(room.start.x + 1)];
  while (stack.length > 0) {
    const at = stack.pop() as number;
    if (at === goal) return true;
    if (cells[at] !== 0) continue;
    cells[at] = 9;
    const x = at % WIDE;
    if (x > 0) stack.push(at - 1);
    if (x < WIDE - 1) stack.push(at + 1);
    if (at >= WIDE) stack.push(at - WIDE);
    if (at < WIDE * (HIGH - 1)) stack.push(at + WIDE);
  }
  return false;
}

// Things that move by the clock alone. `time` counts from the start of the race.

const swing = (time: number, seconds: number, id: number) =>
  0.5 - 0.5 * Math.cos((time / seconds) * Math.PI * 2 + (id % 5) * 0.9);

/** Lower left corner of a pulley shelf. */
export function shelfAt(p: Piece, time: number): [number, number] {
  const s = swing(time, RULES.shelfSeconds, p.id) * RULES.shelfTravel;
  return p.turn % 2 === 0 ? [p.x + s, p.y] : [p.x, p.y + s];
}

/** Middle of a moth. */
export function mothAt(p: Piece, time: number): [number, number] {
  const s = (swing(time, RULES.mothSeconds, p.id) - 0.5) * RULES.mothTravel;
  return p.turn % 2 === 0 ? [p.x + 0.5 + s, p.y + 0.5] : [p.x + 0.5, p.y + 0.5 + s];
}

/** How far a peg flies before it hits something, or the room of those who wait. */
export function pegRange(p: Piece, cells: Cells, room: Room): number {
  const [dx, dy] = AIM[p.turn] as readonly [number, number];
  for (let n = 1; n < WIDE + 4; n++) {
    const [x, y] = [p.x + dx * n, p.y + dy * n];
    if (y < 0 || y >= HIGH || cellAt(cells, x, y) !== 0) return n - 0.5;
    if (room.keep.some((k) => touches(k, [x, y, 1, 1]))) return n - 0.5;
  }
  return WIDE;
}

/** Distance of every flying peg from the middle of its slinger. */
export function pegsAt(p: Piece, time: number, range: number): number[] {
  const out: number[] = [];
  const first = RULES.pegFirst + (p.id % 4) * 0.2;
  for (let k = Math.max(0, Math.floor((time - first - range / RULES.pegSpeed) / RULES.pegEvery)); ; k++) {
    const flown = (time - first - k * RULES.pegEvery) * RULES.pegSpeed;
    if (flown < 0) return out;
    if (flown < range) out.push(flown);
  }
}
