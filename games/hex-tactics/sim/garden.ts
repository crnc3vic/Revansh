import { type Rng, rand, randInt, shuffle } from "@gamerr/kit";
import { cellAt, distance, type Grid, grid } from "./grid.ts";
import { RULES } from "./rules.ts";

export type Ground = "lawn" | "hedge" | "pond" | "stone";

export interface Bed {
  cell: number;
  points: number;
  /** Seat of the player who owns it, or -1. */
  owner: number;
  /** Steps on foot from every cell to this bed. 99 where nobody can walk. */
  steps: number[];
}

export interface Garden {
  radius: number;
  ground: Ground[];
  beds: Bed[];
  /** Per player: the home, then the two cells beside it. */
  homes: [number, number, number][];
}

type Turn = (q: number, r: number) => [number, number];

/** The turns and mirrors that carry one player's corner to the others, so that no corner is better. */
function symmetry(players: number): Turn[] {
  const turn = (times: number): Turn => {
    return (q, r) => {
      let [a, b] = [q, r];
      for (let i = 0; i < times; i++) [a, b] = [-b, a + b];
      return [a, b];
    };
  };
  if (players === 2) return [turn(0), turn(3)];
  if (players === 3) return [turn(0), turn(2), turn(4)];
  if (players === 4) return [turn(0), (q, r) => [-q - r, r], (q, r) => [q + r, -r], turn(3)];
  return [0, 1, 2, 3, 4, 5].map(turn);
}

export const passable = (ground: Ground | undefined): boolean => ground === "lawn" || ground === "hedge";

/** A new garden for every match, the same from every home. */
export function plant(players: number, rng: Rng): Garden {
  const radius = players === 2 ? 3 : players <= 4 ? 4 : 5;
  const g = grid(radius);
  const turns = symmetry(players);
  // With four players the homes form a rectangle, so the first one is a corner at the top.
  const [hq, hr] = players === 4 ? [radius, -radius] : [radius, 0];
  const first = cellAt(g, hq, hr);
  const beside = (g.next[first] as readonly number[]).filter((c) => c >= 0 && distance(g, c, middle(g)) === radius);
  const image = (cell: number) => {
    const { q, r } = g.cells[cell] as { q: number; r: number };
    return turns.map((t) => cellAt(g, ...t(q, r)));
  };
  const [left, right] = [image(beside[0] as number), image(beside[1] as number)];
  const homes = image(first).map((home, i): [number, number, number] => [home, left[i] as number, right[i] as number]);
  const orbits: number[][] = [];
  const met = new Set<number>();
  for (let cell = 0; cell < g.cells.length; cell++) {
    if (met.has(cell)) continue;
    const orbit = [...new Set(image(cell))];
    for (const c of orbit) met.add(c);
    orbits.push(orbit);
  }
  const fromHome = (cell: number) => Math.min(...homes.map(([home]) => distance(g, home, cell)));
  for (;;) {
    const garden = attempt(g, homes, orbits, fromHome, players, rng);
    if (garden) return garden;
  }
}

const middle = (g: Grid) => (g.cells.length - 1) / 2;

function attempt(
  g: Grid,
  homes: Garden["homes"],
  orbits: number[][],
  fromHome: (cell: number) => number,
  players: number,
  rng: Rng,
): Garden | null {
  const ground: Ground[] = g.cells.map(() => "lawn");
  const beds: number[] = [middle(g)];
  const free = shuffle(rng, orbits).filter((o) => fromHome(o[0] as number) > 1 && o[0] !== middle(g));
  const take = (fits: (cell: number) => boolean): number[] | null => {
    const at = free.findIndex((o) => fits(o[0] as number));
    return at < 0 ? null : (free.splice(at, 1)[0] as number[]);
  };
  const apart = (cell: number) => beds.every((b) => distance(g, b, cell) >= 2);
  // One bed near every home, and more that lie between them.
  const near = take((c) => fromHome(c) === 2 && apart(c));
  if (!near || near.length !== homes.length) return null;
  beds.push(...near);
  const between = take((c) => fromHome(c) >= 3 && apart(c));
  if (!between) return null;
  beds.push(...between);
  if (players === 4 && between.length === 2) {
    const more = take((c) => fromHome(c) >= 3 && apart(c));
    if (more) beds.push(...more);
  }
  // Beds of one group may still touch each other.
  if (beds.some((a) => beds.some((b) => a !== b && distance(g, a, b) < 2))) return null;

  // Water lies next to a bed, so that standing there is a risk.
  for (let i = randInt(rng, 2); i < 2; i++) {
    const pond = take((c) => beds.some((b) => distance(g, b, c) === 1));
    for (const c of pond ?? []) ground[c] = "pond";
  }
  for (const c of take(() => true) ?? []) ground[c] = "stone";
  const hedges = g.radius - 1 - (rand(rng) < 0.5 ? 1 : 0);
  for (let i = 0; i < hedges; i++) for (const c of take(() => true) ?? []) ground[c] = "hedge";

  const blocked = ground.filter((x) => !passable(x)).length;
  if (blocked > g.cells.length * 0.22 || !ground.includes("pond")) return null;
  const made: Bed[] = beds.map((cell, i) => ({
    cell,
    points: i === 0 ? RULES.middleBed : RULES.bed,
    owner: -1,
    steps: walk(g, ground, cell),
  }));
  const whole = ground.every((x, cell) => !passable(x) || (made[0] as Bed).steps[cell] !== 99);
  return whole ? { radius: g.radius, ground, beds: made, homes } : null;
}

function walk(g: Grid, ground: readonly Ground[], from: number): number[] {
  const steps = g.cells.map(() => 99);
  steps[from] = 0;
  let edge = [from];
  while (edge.length > 0) {
    const further: number[] = [];
    for (const cell of edge)
      for (const c of g.next[cell] as readonly number[]) {
        if (c < 0 || steps[c] !== 99 || !passable(ground[c])) continue;
        steps[c] = (steps[cell] as number) + 1;
        further.push(c);
      }
    edge = further;
  }
  return steps;
}
