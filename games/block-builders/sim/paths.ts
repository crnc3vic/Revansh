import { clamp } from "@gamerr/kit";
import { type BlockMap, FIELD, gap, MAPS, type Rect, solids } from "./maps.ts";
import { RULES } from "./rules.ts";

const COLS = FIELD.right - FIELD.left + 1;
const ROWS = Math.floor(FIELD.front - FIELD.back) + 1;
const X0 = FIELD.left;
const Z0 = Math.ceil(FIELD.back);
const FAR = 1e6;

const col = (x: number) => Math.max(0, Math.min(COLS - 1, Math.round(x - X0)));
const row = (z: number) => Math.max(0, Math.min(ROWS - 1, Math.round(z - Z0)));

/** Where a crab fits. The maps never change, so this and the fields below are worked out once. */
const OPEN: readonly Uint8Array[] = MAPS.map((map) => {
  const open = new Uint8Array(COLS * ROWS);
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const x = X0 + i;
      const z = Z0 + j;
      const free =
        solids(map).every((r) => gap(r, x, z) >= RULES.crab * 0.98) &&
        x - FIELD.left >= RULES.crab &&
        FIELD.right - x >= RULES.crab &&
        FIELD.front - z >= RULES.crab &&
        z - FIELD.back >= RULES.crab * 0.6;
      if (free) open[j * COLS + i] = 1;
    }
  return open;
});

const known = new Map<string, Float32Array>();
const STEPS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.42],
  [1, -1, 1.42],
  [-1, 1, 1.42],
  [-1, -1, 1.42],
] as const;

function field(map: BlockMap, key: string, starts: () => number[]): Float32Array {
  const name = `${map.id}:${key}`;
  const old = known.get(name);
  if (old) return old;
  const open = OPEN[MAPS.indexOf(map)]!;
  const far = new Float32Array(COLS * ROWS).fill(FAR);
  let edge = starts();
  for (const cell of edge) far[cell] = 0;
  while (edge.length > 0) {
    const next: number[] = [];
    for (const cell of edge) {
      const i = cell % COLS;
      const j = (cell - i) / COLS;
      for (const [di, dj, cost] of STEPS) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= COLS || b >= ROWS) continue;
        const to = b * COLS + a;
        if (!open[to] || (di !== 0 && dj !== 0 && !(open[j * COLS + a] && open[b * COLS + i]))) continue;
        const d = far[cell]! + cost;
        if (d < far[to]! - 0.001) {
          far[to] = d;
          next.push(to);
        }
      }
    }
    edge = next;
  }
  known.set(name, far);
  return far;
}

/** The nearest cell where a crab fits. */
function cellAt(map: BlockMap, x: number, z: number): number {
  const open = OPEN[MAPS.indexOf(map)]!;
  const i = col(x);
  const j = row(z);
  if (open[j * COLS + i]) return j * COLS + i;
  let best = -1;
  let least = FAR;
  for (let size = 1; size <= 5 && best < 0; size++)
    for (let b = Math.max(0, j - size); b <= Math.min(ROWS - 1, j + size); b++)
      for (let a = Math.max(0, i - size); a <= Math.min(COLS - 1, i + size); a++) {
        if (!open[b * COLS + a]) continue;
        const d = Math.hypot(X0 + a - x, Z0 + b - z);
        if (d < least) {
          least = d;
          best = b * COLS + a;
        }
      }
  return best < 0 ? j * COLS + i : best;
}

/** True when every cell between two corners is open. */
function clear(open: Uint8Array, a: number, b: number): boolean {
  const [i0, i1] = [a % COLS, b % COLS].sort((p, q) => p - q) as [number, number];
  const [j0, j1] = [Math.floor(a / COLS), Math.floor(b / COLS)].sort((p, q) => p - q) as [number, number];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!open[j * COLS + i]) return false;
  return true;
}

/** The nearest place where a crab can stand. */
export function standNear(map: BlockMap, x: number, z: number): { x: number; z: number } {
  const cell = cellAt(map, x, z);
  return { x: X0 + (cell % COLS), z: Z0 + Math.floor(cell / COLS) };
}

export type Goal = Rect | { x: number; z: number };

function toGoal(map: BlockMap, goal: Goal): Float32Array {
  if (!("w" in goal)) {
    const cell = cellAt(map, goal.x, goal.z);
    return field(map, `c${cell}`, () => [cell]);
  }
  return field(map, `r${goal.x},${goal.z}`, () => {
    const open = OPEN[MAPS.indexOf(map)]!;
    const cells: number[] = [];
    for (let c = 0; c < open.length; c++)
      if (open[c] && gap(goal, X0 + (c % COLS), Z0 + Math.floor(c / COLS)) < RULES.reach - 0.1) cells.push(c);
    return cells;
  });
}

/** Walking distance, about 1e6 when there is no way. */
export const distance = (map: BlockMap, x: number, z: number, goal: Goal): number =>
  toGoal(map, goal)[cellAt(map, x, z)]!;

/** The direction of the first steps towards a goal, or null when already there. */
export function wayTo(map: BlockMap, x: number, z: number, goal: Goal): { x: number; z: number } | null {
  const far = toGoal(map, goal);
  let cell = cellAt(map, x, z);
  if (far[cell] === 0) {
    // The last bit is a straight line to the goal, or to the nearest point of its edge.
    const end =
      "w" in goal
        ? { x: clamp(x, goal.x - goal.w, goal.x + goal.w), z: clamp(z, goal.z - goal.d, goal.z + goal.d) }
        : goal;
    const d = Math.hypot(end.x - x, end.z - z);
    return d < 0.45 ? null : { x: (end.x - x) / d, z: (end.z - z) / d };
  }
  // Look two cells ahead where nothing is in between, so that the way is round and not a staircase.
  const open = OPEN[MAPS.indexOf(map)]!;
  const first = cell;
  for (let n = 0; n < 2; n++) {
    const i = cell % COLS;
    const j = (cell - i) / COLS;
    let best = cell;
    for (const [di, dj] of STEPS) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= COLS || b >= ROWS) continue;
      const to = b * COLS + a;
      if (di !== 0 && dj !== 0 && !(open[j * COLS + a] && open[b * COLS + i])) continue;
      if (far[to]! < far[best]!) best = to;
    }
    if (best === cell || (n > 0 && !clear(open, first, best))) break;
    cell = best;
  }
  const dx = X0 + (cell % COLS) - x;
  const dz = Z0 + Math.floor(cell / COLS) - z;
  const d = Math.hypot(dx, dz);
  return d < 0.05 ? null : { x: dx / d, z: dz / d };
}

/** For the tests: every place where a crab fits, one row per line. */
export const openCells = (map: BlockMap): { x: number; z: number }[] =>
  [...OPEN[MAPS.indexOf(map)]!].flatMap((free, c) =>
    free ? [{ x: X0 + (c % COLS), z: Z0 + Math.floor(c / COLS) }] : [],
  );
