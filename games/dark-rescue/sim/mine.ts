import { PLANS } from "./maps.ts";

export const COLS = 27;
export const ROWS = 15;
export const CELLS = COLS * ROWS;

export const ROCK = 0;
export const FLOOR = 1;
export const PIT = 2;
export const BOARDS = 3;
export const VENT = 4;
export const DOOR = 5;
export const LIFT = 6;

export type ItemKind = "lamp" | "bell" | "rope" | "horn";

export interface Spot {
  x: number;
  y: number;
}

export interface Door extends Spot {
  /** Plates on either side. Any one of them holds the door. */
  plates: number[];
}

/** Everything about a mine that never changes. It is read from its plan once and not kept in the state. */
export interface Mine {
  key: string;
  kind: Uint8Array;
  lift: number[];
  /** The middle of the lift. */
  home: Spot;
  pen: Spot;
  doors: Door[];
  /** Cell and door of every plate. */
  plates: { i: number; door: number }[];
  items: (Spot & { kind: ItemKind })[];
  /** Corners of each badger's round. */
  rounds: Spot[][];
  moles: Spot[];
  moths: Spot[];
  /** How many doors lie between a cell and the lift. -1 in rock and pits. */
  zone: Int8Array;
}

export const at = (x: number, y: number) => y * COLS + x;
export const cellOf = (p: Spot) => at(Math.round(p.x), Math.round(p.y));
export const spotOf = (i: number): Spot => ({ x: i % COLS, y: Math.floor(i / COLS) });
export const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const DIRS = [1, COLS, -1, -COLS] as const;

const mines = new Map<number, Mine>();

/** `flip`: 1 mirrors left and right, 2 up and down, 3 both. */
export function mineOf(plan: number, flip: number): Mine {
  const id = plan * 4 + flip;
  let mine = mines.get(id);
  if (!mine) {
    mine = read(plan, flip);
    mines.set(id, mine);
  }
  return mine;
}

const ITEMS: Record<string, ItemKind> = { l: "lamp", o: "bell", r: "rope", h: "horn" };

function read(plan: number, flip: number): Mine {
  const { key, rows } = PLANS[plan] as (typeof PLANS)[number];
  const kind = new Uint8Array(CELLS);
  const mine: Mine = {
    key,
    kind,
    lift: [],
    home: { x: 0, y: 0 },
    pen: { x: 0, y: 0 },
    doors: [],
    plates: [],
    items: [],
    rounds: [],
    moles: [],
    moths: [],
    zone: new Int8Array(CELLS).fill(-1),
  };
  const corners: (Spot | undefined)[] = [];
  const plates: { i: number; door: number }[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const mark = rows[flip & 2 ? ROWS - 1 - y : y]?.[flip & 1 ? COLS - 1 - x : x] ?? "#";
      const i = at(x, y);
      kind[i] =
        mark === "#"
          ? ROCK
          : mark === "~"
            ? PIT
            : mark === "="
              ? BOARDS
              : mark === "^"
                ? VENT
                : mark === "L"
                  ? LIFT
                  : mark === "A" || mark === "B"
                    ? DOOR
                    : FLOOR;
      if (mark === "L") mine.lift.push(i);
      if (mark === "G") mine.pen = { x, y };
      if (mark === "A" || mark === "B") mine.doors[mark === "A" ? 0 : 1] = { x, y, plates: [] };
      if (mark === "a" || mark === "b") plates.push({ i, door: mark === "a" ? 0 : 1 });
      if (mark >= "1" && mark <= "8") corners[Number(mark) - 1] = { x, y };
      if (mark === "m") mine.moles.push({ x, y });
      if (mark === "t") mine.moths.push({ x, y });
      const item = ITEMS[mark];
      if (item) mine.items.push({ x, y, kind: item });
    }
  }
  const middle = mine.lift.map(spotOf);
  mine.home = {
    x: middle.reduce((n, p) => n + p.x, 0) / middle.length,
    y: middle.reduce((n, p) => n + p.y, 0) / middle.length,
  };
  for (const n of [0, 4]) {
    const round = corners.slice(n, n + 4).filter((c): c is Spot => c !== undefined);
    if (round.length > 0) mine.rounds.push(round);
  }
  mine.plates = plates;
  plates.forEach(({ door }, n) => {
    mine.doors[door]?.plates.push(n);
  });
  // Zones: flood from the lift, and count the doors on the way.
  let front = [cellOf(mine.home)];
  for (const i of front) mine.zone[i] = 0;
  for (let depth = 0; front.length > 0; depth++) {
    const next: number[] = [];
    for (let k = 0; k < front.length; k++) {
      for (const d of DIRS) {
        const i = (front[k] as number) + d;
        if (mine.zone[i] !== -1 || kind[i] === ROCK || kind[i] === PIT || kind[i] === BOARDS) continue;
        mine.zone[i] = kind[i] === DOOR ? depth + 1 : depth;
        (kind[i] === DOOR ? next : front).push(i);
      }
    }
    front = next;
  }
  return mine;
}

// Ways through a mine

/** Steps to `target` from every cell, or -1. `open` has a bit for each open door. Boards and pits count as closed. */
export function wayTo(mine: Mine, target: number, open: number): Int16Array {
  let known = ways.get(mine);
  if (!known) {
    known = new Map();
    ways.set(mine, known);
  }
  const id = target * 4 + open;
  let far = known.get(id);
  if (!far) {
    far = flood(mine, target, open);
    known.set(id, far);
  }
  return far;
}

/** Only a store of finished sums: the same question always has the same answer. */
const ways = new WeakMap<Mine, Map<number, Int16Array>>();

export const ALL_OPEN = 3;

function flood(mine: Mine, target: number, open: number): Int16Array {
  const far = new Int16Array(CELLS).fill(-1);
  const queue = [target];
  far[target] = 0;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k] as number;
    for (const d of DIRS) {
      const j = i + d;
      if (far[j] !== -1 || !walkable(mine, j, open)) continue;
      far[j] = (far[i] as number) + 1;
      queue.push(j);
    }
  }
  return far;
}

function walkable(mine: Mine, i: number, open: number): boolean {
  const kind = mine.kind[i];
  if (kind === DOOR) return mine.doors.some((d, n) => at(d.x, d.y) === i && (open & (1 << n)) !== 0);
  return kind === FLOOR || kind === LIFT || kind === VENT;
}

/** The neighbour of `i` that is nearer to the target of `way`, or `i` itself. `turn` varies which of two equal ways is taken. */
export function nextCell(way: Int16Array, i: number, turn = 0): number {
  let best = i;
  let least = way[i] === -1 ? Number.POSITIVE_INFINITY : (way[i] as number);
  for (let n = 0; n < 4; n++) {
    const j = i + (DIRS[(n + turn) % 4] as number);
    const far = way[j] as number;
    if (far < 0 || far >= least) continue;
    least = far;
    best = j;
  }
  return best;
}

/** Whether light passes from one place to another. Only rock and closed doors stop it. */
export function sees(mine: Mine, open: number, a: Spot, b: Spot): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const steps = Math.ceil(Math.hypot(dx, dy) * 3);
  for (let n = 1; n < steps; n++) {
    const i = at(Math.round(a.x + (dx * n) / steps), Math.round(a.y + (dy * n) / steps));
    if (blocks(mine, i, open)) return false;
  }
  return true;
}

export function blocks(mine: Mine, i: number, open: number): boolean {
  const kind = mine.kind[i];
  if (kind === ROCK) return true;
  return kind === DOOR && !mine.doors.some((d, n) => at(d.x, d.y) === i && (open & (1 << n)) !== 0);
}
