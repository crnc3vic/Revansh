/** The floor is a grid of six-sided tiles. Odd rows are shifted by half a tile. */
export const TILE = 1.45;
const WIDE = Math.sqrt(3) * TILE;
const TALL = 1.5 * TILE;
const COLS = 8;
const ROWS = 5;
const ROW_LENGTH = COLS * 2 + 1;
export const TILE_COUNT = ROW_LENGTH * (ROWS * 2 + 1);

export const GONE = 0;
export const CRACKED = 1;
export const WHOLE = 2;

export interface Spot {
  x: number;
  y: number;
}

export const tileX = (i: number): number => ((i % ROW_LENGTH) - COLS + (Math.floor(i / ROW_LENGTH) % 2) * 0.5) * WIDE;
export const tileY = (i: number): number => (Math.floor(i / ROW_LENGTH) - ROWS) * TALL;

/** Centre of every place in the grid. */
export const SPOTS: readonly Spot[] = Array.from({ length: TILE_COUNT }, (_, i) => ({ x: tileX(i), y: tileY(i) }));

/** Places next to each place. */
export const NEXT: readonly (readonly number[])[] = SPOTS.map((a) =>
  SPOTS.flatMap((b, j) => {
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    return d > 0.1 && d < WIDE * 1.1 ? [j] : [];
  }),
);

/** The place under a point, or -1 outside the grid. */
export function tileAt(x: number, y: number): number {
  const near = Math.round(y / TALL);
  let best = -1;
  let nearest = TILE * TILE;
  for (let row = near - 1; row <= near + 1; row++) {
    if (row < -ROWS || row > ROWS) continue;
    const shift = ((row + ROWS) % 2) * 0.5;
    const col = Math.round(x / WIDE - shift);
    if (col < -COLS || col > COLS) continue;
    const dx = x - (col + shift) * WIDE;
    const dy = y - row * TALL;
    const d = dx * dx + dy * dy;
    if (d < nearest) {
      nearest = d;
      best = (row + ROWS) * ROW_LENGTH + col + COLS;
    }
  }
  return best;
}

export type FloorId = "bigBath" | "plughole" | "twinTubs" | "cross";

export interface Plan {
  id: FloorId;
  /** Whether there is floor at a point, for the largest size. */
  has(x: number, y: number): boolean;
}

const oval = (x: number, y: number, rx: number, ry: number) => (x / rx) ** 2 + (y / ry) ** 2;

export const PLANS: readonly Plan[] = [
  { id: "bigBath", has: (x, y) => (x / 17.8) ** 4 + (y / 10.4) ** 4 < 1 },
  { id: "plughole", has: (x, y) => oval(x, y, 18.4, 11) < 1 && oval(x, y, 5.6, 3.4) > 1 },
  {
    id: "twinTubs",
    has: (x, y) => oval(Math.abs(x) - 9.6, y, 8.6, 10.4) < 1 || (Math.abs(x) < 6 && Math.abs(y) < 3.4),
  },
  {
    id: "cross",
    has: (x, y) => (Math.abs(x) < 18 && Math.abs(y) < 4.6) || (Math.abs(x) < 9.2 && Math.abs(y) < 10.6),
  },
];

/** Smaller groups get a smaller floor, so that nobody has to go looking for a fight. */
export const sizeFor = (players: number): number => (players <= 3 ? 0.8 : players <= 5 ? 0.94 : 1);

export function planFloor(plan: Plan, size: number): number[] {
  return SPOTS.map(({ x, y }) => (plan.has(x / size, y / size) ? WHOLE : GONE));
}

export const standRadius = (players: number): number => 6 + players * 0.5;

export function standFloor(players: number): number[] {
  const r = standRadius(players);
  return SPOTS.map(({ x, y }) => (Math.hypot(x, y) < r ? WHOLE : GONE));
}

/** Places for `count` players, spread evenly around the middle of a floor and away from its edges. */
export function startSpots(tiles: readonly number[], count: number, turn: number): Spot[] {
  const inner = SPOTS.filter((_, i) => tiles[i] !== GONE && NEXT[i]?.length === 6 && NEXT[i].every((j) => tiles[j]));
  const reach = Math.max(...inner.map((s) => Math.abs(s.x)));
  const free = new Set(inner);
  return Array.from({ length: count }, (_, k) => {
    const a = turn + (k / count) * Math.PI * 2;
    const x = Math.cos(a) * reach * 0.72;
    const y = Math.sin(a) * reach * 0.42;
    let best = inner[0] as Spot;
    let nearest = Number.POSITIVE_INFINITY;
    for (const s of free) {
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < nearest) {
        nearest = d;
        best = s;
      }
    }
    free.delete(best);
    for (const s of free) if (Math.hypot(s.x - best.x, s.y - best.y) < 2.6) free.delete(s);
    return { x: best.x, y: best.y };
  });
}
