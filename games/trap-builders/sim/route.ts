import { STEP } from "@gamerr/kit";
import { moveBody, newBody } from "./body.ts";
import { type Cells, cellAt, type Piece, sweepOf } from "./pieces.ts";
import type { Box, Room } from "./rooms.ts";
import { HIGH, RULES, WIDE } from "./rules.ts";

/** One way to get from one standing place to another, found by trying it. */
export interface Leg {
  from: number;
  /** Where it ends, or -1 in the drawer. */
  to: number;
  dir: 1 | -1;
  jump: boolean;
  /** What to do in every step: the stick, and Jump as 0 up, 1 held, 2 pressed. */
  stick: number[];
  button: number[];
  path: number[];
  high: number[];
  cost: number;
}

export interface Route {
  /** The best next leg from every place that leads to the drawer. */
  best: Map<number, Leg>;
  /** Seconds to the drawer from there. */
  left: Map<number, number>;
}

/** Standing places are half a cell apart. */
export const placeAt = (x: number, y: number) => Math.round(y) * 100 + Math.round(x * 2);
const xOf = (place: number) => (place % 100) / 2;
const yOf = (place: number) => Math.floor(place / 100);

interface Try {
  dir: 1 | -1;
  /** Steps that Jump is held, or 0 to run off the edge. */
  hold: number;
  /** Steps after which the stick goes back to the middle. */
  push: number;
  /** At a wall: go away from it, or climb it. */
  wall?: "away" | "climb";
}

const TRIES: Try[] = ([1, -1] as const).flatMap((dir): Try[] => [
  { dir, hold: 0, push: 99 },
  { dir, hold: 0, push: 8 },
  { dir, hold: 99, push: 99 },
  { dir, hold: 99, push: 26 },
  { dir, hold: 99, push: 14 },
  { dir, hold: 6, push: 99 },
  { dir, hold: 6, push: 12 },
  { dir, hold: 99, push: 99, wall: "away" },
  { dir, hold: 99, push: 99, wall: "climb" },
]);

/**
 * Looks for the way from the start to the drawer by jumping from every place it reaches, with the same code
 * that moves the players. Work it off in slices with `next`, because a TV is slow.
 */
export function* findRoute(
  room: Room,
  pieces: readonly Piece[],
  cells: Cells,
  pull: number,
): Generator<undefined, Route> {
  const slow: [Box, number][] = [];
  const sharp: Box[] = [];
  for (const p of pieces) {
    if (p.kind === "cactus") sharp.push([p.x, p.y, 1, 1]);
    if (p.kind === "moth") slow.push([sweepOf(p), 1.2]);
    if (p.kind === "iron") {
      let y = p.y;
      while (y > 0 && cellAt(cells, p.x, y - 1) === 0 && cellAt(cells, p.x + 1, y - 1) === 0) y--;
      slow.push([[p.x, y, 2, p.y - y], 0.6]);
      sharp.push([p.x, p.y, 2, 1]);
    }
  }
  const legs: Leg[] = [];
  const queue: number[] = [];
  const known = new Set<number>();
  const visit = (place: number) => {
    if (known.has(place)) return;
    known.add(place);
    queue.push(place);
  };
  for (let x = Math.ceil(room.start.x); x <= room.start.x + room.start.w; x++) visit(placeAt(x, room.start.y));
  while (queue.length > 0) {
    const from = queue.shift() as number;
    // Jumping from every half cell would find nothing new, except beside an edge.
    const [x, y] = [xOf(from), yOf(from)];
    const edge = cellAt(cells, x - 0.6, y - 0.5) === 0 || cellAt(cells, x + 0.6, y - 0.5) === 0;
    for (const t of TRIES) {
      if (t.hold > 0 && from % 2 === 1 && !edge) continue;
      const leg = attempt(from, t, room, cells, sharp, slow, pull);
      if (!leg) continue;
      legs.push(leg);
      if (leg.to >= 0) visit(leg.to);
    }
    yield;
  }
  const best = new Map<number, Leg>();
  const left = new Map<number, number>([[-1, 0]]);
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = legs.length - 1; i >= 0; i--) {
      const leg = legs[i] as Leg;
      const after = left.get(leg.to);
      if (after === undefined) continue;
      const all = after + leg.cost;
      if (all >= (left.get(leg.from) ?? Number.POSITIVE_INFINITY) - 1e-9) continue;
      left.set(leg.from, all);
      best.set(leg.from, leg);
      changed = true;
    }
    yield;
  }
  return { best, left };
}

const [HALF, TALL] = [RULES.halfWidth, RULES.height];

const meets = (b: { x: number; y: number }, box: Box) =>
  b.x + HALF > box[0] && b.x - HALF < box[0] + box[2] && b.y + TALL > box[1] && b.y < box[1] + box[3];

function attempt(
  from: number,
  { dir, hold, push, wall }: Try,
  room: Room,
  cells: Cells,
  sharp: readonly Box[],
  slow: readonly [Box, number][],
  pull: number,
): Leg | null {
  const b = newBody(xOf(from), yOf(from), dir, pull);
  const leg: Leg = { from, to: from, dir, jump: hold > 0, stick: [], button: [], path: [], high: [], cost: 0 };
  let stick: number = dir;
  let kicks = 0;
  let kickedAt = -99;
  let worst = 0;
  for (let n = 0; n < 150; n++) {
    let button = n === 0 && hold > 0 ? 2 : n < hold ? 1 : 0;
    if (n >= push && kicks === 0) stick = 0;
    if (wall && b.wall !== 0 && !b.ground && b.vy < 4 && n - kickedAt > 8 && kicks < (wall === "climb" ? 5 : 1)) {
      button = 2;
      kicks++;
      kickedAt = n;
      if (wall === "away") stick = -b.wall;
    }
    leg.stick.push(stick);
    leg.button.push(button);
    const what = moveBody(b, cells, [], stick, button === 2, button > 0);
    leg.path.push(b.x);
    leg.high.push(b.y);
    if (b.y < -0.5) return null;
    for (const s of sharp) if (meets(b, s)) return null;
    if (meets(b, room.drawer)) return end(leg, -1, n, worst);
    for (const [area, cost] of slow) if (cost > worst && meets(b, area)) worst = cost;
    // One place further on the same floor is a step.
    if (hold === 0 && b.ground && Math.abs(b.x - xOf(from)) >= 0.5) {
      const to = placeAt(b.x, b.y);
      return to === from ? null : end(leg, to, n, worst);
    }
    if (what === "land" || (b.ground && n > 3)) {
      const to = placeAt(b.x, b.y);
      return to === from ? null : end(leg, to, n, worst);
    }
  }
  return null;
}

function end(leg: Leg, to: number, steps: number, danger: number): Leg {
  leg.to = to;
  // A jump is a risk, so walk when both lead there.
  leg.cost = (steps + 1) * STEP + danger + (leg.jump ? 0.12 : 0);
  return leg;
}

/** Does a thing in this box leave the best way from the start as it is? */
export function clearOf(route: Route, room: Room, box: Box): boolean {
  let at = startOf(room);
  for (let guard = 0; guard < 80 && at >= 0; guard++) {
    const leg = route.best.get(at);
    if (!leg) return false;
    for (let i = 0; i < leg.path.length; i++) {
      if (meets({ x: leg.path[i] as number, y: leg.high[i] as number }, box)) return false;
    }
    at = leg.to;
  }
  return at < 0;
}

/** The place in the middle of the start. */
export const startOf = ({ start }: Room) => placeAt(Math.round(start.x + start.w / 2), start.y);

/** Cells near the way that good builders use: where socks run and jump. */
export function trail(route: Route, room: Room): [number, number][] {
  const cells: [number, number][] = [];
  const seen = new Set<number>();
  let at = startOf(room);
  for (let guard = 0; guard < 80; guard++) {
    const leg = route.best.get(at);
    if (!leg || seen.has(at)) break;
    seen.add(at);
    for (let i = 0; i < leg.path.length; i += 4) {
      const x = Math.floor(leg.path[i] as number);
      const y = Math.floor((leg.high[i] as number) + 0.4);
      const last = cells.at(-1);
      if (x >= 0 && x < WIDE && y >= 0 && y < HIGH && (last?.[0] !== x || last[1] !== y)) cells.push([x, y]);
    }
    at = leg.to;
  }
  return cells;
}
