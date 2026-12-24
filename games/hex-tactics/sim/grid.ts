/**
 * A hexagon made of hexagons with their points up. A cell is a number, its place in `cells`. A grid never
 * changes, so grids are kept here and the state only names its radius.
 */
export interface Grid {
  radius: number;
  /** Axial coordinates: `q` to the right, `r` down and to the right. */
  cells: readonly { q: number; r: number }[];
  /** Six neighbours for each cell, clockwise from the right. -1 is outside the fence. */
  next: readonly (readonly number[])[];
}

const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
] as const;

const made = new Map<number, Grid>();

export function grid(radius: number): Grid {
  const known = made.get(radius);
  if (known) return known;
  const cells: { q: number; r: number }[] = [];
  for (let r = -radius; r <= radius; r++)
    for (let q = -radius; q <= radius; q++) if (Math.abs(q + r) <= radius) cells.push({ q, r });
  const next = cells.map(({ q, r }) =>
    DIRECTIONS.map(([dq, dr]) => cells.findIndex((c) => c.q === q + dq && c.r === r + dr)),
  );
  const result = { radius, cells, next };
  made.set(radius, result);
  return result;
}

export const cellAt = (g: Grid, q: number, r: number): number => g.cells.findIndex((c) => c.q === q && c.r === r);

export function distance(g: Grid, a: number, b: number): number {
  const p = g.cells[a] as { q: number; r: number };
  const o = g.cells[b] as { q: number; r: number };
  const q = p.q - o.q;
  const r = p.r - o.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}

/** Centre of a cell, in hexagon widths, with y pointing down. */
export function place(g: Grid, cell: number): { x: number; y: number } {
  const { q, r } = g.cells[cell] as { q: number; r: number };
  return { x: q + r / 2, y: (r * Math.sqrt(3)) / 2 };
}
