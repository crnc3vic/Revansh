import { TAU } from "@gamerr/kit";
import { type Hole, isOpen, type Spot } from "./holes.ts";

const CELL = 0.5;
const LEFT = -21;
const TOP = -11;
const COLS = 85;
const ROWS = 45;
/** Directions that are tried for a putt, and how far it may go. */
const RAYS = 72;
const LONGEST = 26;
/** What one more putt is worth, in units of way. */
const ONE_MORE = 12;

/** For every spot of a hole: whether a ball fits, and how far the way to the cup is. */
interface Guide {
  open: boolean[];
  far: number[];
  /** Whether the cup can be reached straight from here. Filled when first asked. */
  direct: (boolean | undefined)[];
}

const guides = new Map<Hole, Guide>();

const cellOf = (x: number, z: number) =>
  Math.max(0, Math.min(ROWS - 1, Math.round((z - TOP) / CELL))) * COLS +
  Math.max(0, Math.min(COLS - 1, Math.round((x - LEFT) / CELL)));
const spotOf = (cell: number): Spot => ({ x: LEFT + (cell % COLS) * CELL, z: TOP + Math.floor(cell / COLS) * CELL });

const AROUND = [-1, 0, 1].flatMap((dz) =>
  [-1, 0, 1].filter((dx) => dx !== 0 || dz !== 0).map((dx) => ({ dx, dz, d: Math.hypot(dx, dz) * CELL })),
);

function guideOf(hole: Hole): Guide {
  const known = guides.get(hole);
  if (known) return known;
  const open = Array.from({ length: COLS * ROWS }, (_, i) => {
    const { x, z } = spotOf(i);
    return isOpen(hole, x, z);
  });
  const far = open.map(() => Number.POSITIVE_INFINITY);
  const start = cellOf(hole.cup.x, hole.cup.z);
  far[start] = 0;
  // Spreads out from the cup until no way gets shorter.
  let edge = [start];
  while (edge.length > 0) {
    const next = new Set<number>();
    for (const cell of edge) {
      for (const n of neighbours(cell)) {
        const d = (far[cell] as number) + n.d;
        if (!open[n.cell] || d >= (far[n.cell] as number) - 1e-9) continue;
        far[n.cell] = d;
        next.add(n.cell);
      }
    }
    edge = [...next];
  }
  const guide: Guide = { open, far, direct: [] };
  guides.set(hole, guide);
  return guide;
}

function neighbours(cell: number): { cell: number; d: number }[] {
  const [col, row] = [cell % COLS, Math.floor(cell / COLS)];
  return AROUND.filter(({ dx, dz }) => col + dx >= 0 && col + dx < COLS && row + dz >= 0 && row + dz < ROWS).map(
    ({ dx, dz, d }) => ({ cell: cell + dz * COLS + dx, d }),
  );
}

/** True when a ball can roll straight from one spot to the other. Moving things do not count. */
export function isClear(hole: Hole, from: Spot, to: Spot): boolean {
  const { open } = guideOf(hole);
  const d = Math.hypot(to.x - from.x, to.z - from.z);
  // A ball may lie against a wall, where no open cell is. So the first bit is not checked.
  for (let s = 0.8; s < d; s += CELL / 2) {
    const k = s / d;
    if (!open[cellOf(from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k)]) return false;
  }
  return true;
}

/** Length of the way to the cup. */
export const wayLeft = (hole: Hole, at: Spot): number => guideOf(hole).far[onWay(hole, at)] as number;

/**
 * Where a good putt from here ends: in the cup when the way is free, and otherwise at the spot that
 * leaves the easiest next putt.
 */
export function nextGoal(hole: Hole, from: Spot): Spot & { cup: boolean } {
  if (isClear(hole, from, hole.cup)) return { ...hole.cup, cup: true };
  const { open, far, direct } = guideOf(hole);
  let best = spotOf(onWay(hole, from));
  let least = Number.POSITIVE_INFINITY;
  for (let k = 0; k < RAYS; k++) {
    const [c, s] = [Math.cos((k / RAYS) * TAU), Math.sin((k / RAYS) * TAU)];
    for (let d = 0.8; d < LONGEST; d += CELL / 2) {
      const spot = { x: from.x + c * d, z: from.z + s * d };
      const cell = cellOf(spot.x, spot.z);
      if (!open[cell]) break;
      // A look every unit is enough.
      if (d % 1 > 0.3 || d < 2) continue;
      direct[cell] ??= isClear(hole, spotOf(cell), hole.cup);
      const cost = (far[cell] as number) + d * 0.1 + (direct[cell] ? 0 : ONE_MORE);
      if (cost >= least) continue;
      least = cost;
      best = spot;
    }
  }
  return { ...best, cup: false };
}

/** The nearest cell from which the cup can be reached. */
function onWay(hole: Hole, { x, z }: Spot): number {
  const { far } = guideOf(hole);
  const here = cellOf(x, z);
  if (Number.isFinite(far[here])) return here;
  let best = cellOf(hole.cup.x, hole.cup.z);
  let nearest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < far.length; i++) {
    if (!Number.isFinite(far[i])) continue;
    const s = spotOf(i);
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d < nearest) {
      nearest = d;
      best = i;
    }
  }
  return best;
}
