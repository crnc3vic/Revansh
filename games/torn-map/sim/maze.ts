import { type Rng, rand, randInt, shuffle } from "@gamerr/kit";
import { RULES } from "./rules.ts";

/** A rectangle of squares whose map one person holds. */
export interface Zone {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Whose piece it is. While that phone is away somebody else holds it, see `holder`. */
  seat: number;
}

/** One maze. It never changes once it is made. Squares count from the top left, row by row. */
export interface Maze {
  w: number;
  h: number;
  /** For each square two numbers: is there a wall to its right, and one below it? */
  walls: number[];
  zones: Zone[];
  /** In the top row. Its door leads out at the top. */
  exit: number;
  holes: number[];
  /** By the place of the player in the list of players. */
  homes: number[];
  keys: number[];
}

/** Right, down, left, up. */
export const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

export const middle = (m: Pick<Maze, "w">, cell: number) => ({
  x: (cell % m.w) + 0.5,
  y: Math.floor(cell / m.w) + 0.5,
});

export const cellAt = (m: Pick<Maze, "w" | "h">, x: number, y: number) =>
  Math.min(m.h - 1, Math.max(0, Math.floor(y))) * m.w + Math.min(m.w - 1, Math.max(0, Math.floor(x)));

/** The square beside this one, or -1 at the edge. */
export function beside(m: Pick<Maze, "w" | "h">, cell: number, dir: number): number {
  const [dx, dy] = DIRS[dir] as readonly [number, number];
  const x = (cell % m.w) + dx;
  const y = Math.floor(cell / m.w) + dy;
  return x < 0 || y < 0 || x >= m.w || y >= m.h ? -1 : y * m.w + x;
}

/** The place in `walls` of the wall on this side of a square. Only for sides that are not the edge. */
export const wallOn = (m: Pick<Maze, "w">, cell: number, dir: number) =>
  dir === 0 ? cell * 2 : dir === 1 ? cell * 2 + 1 : dir === 2 ? (cell - 1) * 2 : (cell - m.w) * 2 + 1;

export const open = (m: Pick<Maze, "w" | "h" | "walls">, cell: number, dir: number) =>
  beside(m, cell, dir) >= 0 && m.walls[wallOn(m, cell, dir)] === 0;

/** Where a wall stands: from its first end to its second. */
export function wallEnds(m: Pick<Maze, "w">, wall: number): [number, number, number, number] {
  const cell = wall >> 1;
  const x = cell % m.w;
  const y = Math.floor(cell / m.w);
  return wall % 2 === 0 ? [x + 1, y, x + 1, y + 1] : [x, y + 1, x + 1, y + 1];
}

export const zoneAt = (m: Maze, cell: number): Zone => {
  const x = cell % m.w;
  const y = Math.floor(cell / m.w);
  return m.zones.find((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) as Zone;
};

/** Steps from every square to `goal`, -1 where there is no way. Squares in `shut` cannot be crossed. */
export function steps(m: Pick<Maze, "w" | "h" | "walls">, goal: number, shut: readonly number[] = []): number[] {
  const far = Array.from({ length: m.w * m.h }, () => -1);
  far[goal] = 0;
  const line = [goal];
  for (const cell of line)
    for (let d = 0; d < 4; d++) {
      const next = beside(m, cell, d);
      if (next < 0 || !open(m, cell, d) || far[next] !== -1 || shut.includes(next)) continue;
      far[next] = (far[cell] as number) + 1;
      line.push(next);
    }
  return far;
}

const known = new WeakMap<Maze, Map<number, number[]>>();

/** Steps to `goal` around all holes. A maze never changes, so each way is looked for once. */
export function wayTo(m: Maze, goal: number): number[] {
  let ways = known.get(m);
  if (!ways) {
    ways = new Map();
    known.set(m, ways);
  }
  let way = ways.get(goal);
  if (!way) {
    way = steps(m, goal, m.holes);
    ways.set(goal, way);
  }
  return way;
}

/**
 * Cuts the maze into `count` rectangles in one, two or three rows, as equal as they can be, and then as square as
 * they can be.
 */
export function cut(w: number, h: number, count: number): Omit<Zone, "seat">[] {
  let best: Omit<Zone, "seat">[] = [];
  let least = Number.POSITIVE_INFINITY;
  const spread = (total: number, parts: number) => {
    const ends = Array.from({ length: parts + 1 }, (_, i) => Math.round((total * i) / parts));
    return ends.slice(1).map((end, i) => [ends[i] as number, end - (ends[i] as number)] as const);
  };
  const consider = (rows: readonly (readonly [height: number, count: number])[]) => {
    let y = 0;
    const zones = rows.flatMap(([height, n]) => {
      const row = spread(w, n).map(([x, width]) => ({ x, y, w: width, h: height }));
      y += height;
      return row;
    });
    const sizes = zones.map((z) => z.w * z.h);
    const usual = (w * h) / count;
    // A long side makes the squares small on the phone.
    const long = Math.max(...zones.map((z) => Math.max(z.w, z.h)));
    const cost = (Math.max(...sizes) - Math.min(...sizes)) / usual + (2 * long) / Math.sqrt(usual);
    if (cost < least) [best, least] = [zones, cost];
  };
  consider([[h, count]]);
  for (let a = 1; a < count; a++)
    for (let ha = 1; ha < h; ha++)
      consider([
        [ha, a],
        [h - ha, count - a],
      ]);
  return best;
}

/** A winding maze without loops, and then a few walls fewer. */
function carve(w: number, h: number, rng: Rng): number[] {
  const m = { w, h, walls: Array.from({ length: w * h * 2 }, () => 1) };
  const seen = new Set([randInt(rng, w * h)]);
  const trail = [...seen];
  while (trail.length > 0) {
    const cell = trail.at(-1) as number;
    const ways = [0, 1, 2, 3].filter((d) => beside(m, cell, d) >= 0 && !seen.has(beside(m, cell, d)));
    if (ways.length === 0) {
      trail.pop();
      continue;
    }
    const d = ways[randInt(rng, ways.length)] as number;
    const next = beside(m, cell, d);
    m.walls[wallOn(m, cell, d)] = 0;
    seen.add(next);
    trail.push(next);
  }
  const standing = innerWalls(m).filter((i) => m.walls[i] === 1);
  for (const i of shuffle(rng, standing).slice(0, Math.round(standing.length * RULES.gaps))) m.walls[i] = 0;
  return m.walls;
}

/** The places in `walls` that are not the edge of the maze. */
export function innerWalls(m: Pick<Maze, "w" | "h">): number[] {
  const out: number[] = [];
  for (let cell = 0; cell < m.w * m.h; cell++)
    for (const d of [0, 1]) if (beside(m, cell, d) >= 0) out.push(cell * 2 + d);
  return out;
}

export interface Order {
  w: number;
  h: number;
  holes: number;
  /** The seats of the people who hold a piece. */
  holders: readonly number[];
  /** The seats of all players. */
  players: readonly number[];
  /** Who holds this zone now. */
  held: (zone: Zone) => number;
}

export function makeMaze({ w, h, holes, holders, players, held }: Order, rng: Rng): Maze {
  const m: Maze = { w, h, walls: carve(w, h, rng), zones: [], exit: 0, holes: [], homes: [], keys: [] };
  const seats = shuffle(rng, holders);
  m.zones = cut(w, h, Math.max(2, holders.length)).map((z, i) => ({ ...z, seat: seats[i % seats.length] as number }));
  const edge = Math.floor(w / 4);
  m.exit = edge + randInt(rng, w - 2 * edge);

  const alone = new Set(m.zones.map(held)).size < 2;
  const cells = Array.from({ length: w * h }, (_, i) => i);
  const used = new Set([m.exit]);
  /** A free square for this seat on somebody else's map, far enough from what `far` measures. */
  const pick = (seat: number, far: number[], least: number): number => {
    const free = shuffle(rng, cells).filter((c) => !used.has(c) && (alone || held(zoneAt(m, c)) !== seat));
    const at = (c: number) => far[c] as number;
    const cell = free.find((c) => at(c) >= least) ?? free.reduce((a, b) => (at(b) > at(a) ? b : a));
    used.add(cell);
    return cell;
  };
  const toExit = steps(m, m.exit);
  const least = Math.round((w + h) / 2);
  for (const seat of players) m.keys.push(pick(seat, toExit, least));
  players.forEach((seat, i) => {
    m.homes.push(pick(seat, steps(m, m.keys[i] as number), least));
  });

  // Holes lie where people want to walk, as long as there is another way.
  const must = [...m.homes, ...m.keys];
  const busy = cells.map(() => 0);
  const walk = (from: number, far: number[]) => {
    for (let c = from; far[c] !== 0; ) {
      c = [0, 1, 2, 3]
        .filter((d) => open(m, c, d))
        .map((d) => beside(m, c, d))
        .find((n) => far[n] === (far[c] as number) - 1) as number;
      busy[c] = (busy[c] as number) + 1;
    }
  };
  m.homes.forEach((home, i) => {
    walk(home, steps(m, m.keys[i] as number));
    walk(m.keys[i] as number, toExit);
  });
  const near = new Set(m.homes.flatMap((c) => [0, 1, 2, 3].filter((d) => open(m, c, d)).map((d) => beside(m, c, d))));
  const wish = cells
    .filter((c) => !used.has(c) && !near.has(c))
    .map((c) => ({ c, want: (busy[c] as number) + rand(rng) * 0.9 }))
    .sort((a, b) => b.want - a.want);
  const apart = (a: number, b: number) => Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
  // Spread out if there is room for it.
  for (const gap of [4, 3, 2, 1])
    for (const { c } of wish) {
      if (m.holes.length === holes) break;
      if (m.holes.some((o) => apart(o, c) < gap)) continue;
      const far = steps(m, m.exit, [...m.holes, c]);
      if (must.every((cell) => far[cell] !== -1)) m.holes.push(c);
    }
  return m;
}
