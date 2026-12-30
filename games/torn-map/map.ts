import { type Picture, packDrawing, seatLook, shapePoints } from "@gamerr/kit";
import { holder, type State } from "./sim/index.ts";
import { type Maze, middle, wallEnds, wallOn, type Zone, zoneAt } from "./sim/maze.ts";

const INK = "#3a2a20";
const TEAR = "#c9a672";
const EXIT = "#c8501e";
/** Around the paper, as a share of the square. */
const EDGE = 0.045;

type Page = { strokes: number[][]; colors: number[] };

const drawn = new WeakMap<Maze, Map<string, Picture>>();

/** The zones whose map this seat holds now. */
export const pieces = (state: Readonly<State>, seat: number): Zone[] =>
  state.maze.zones.filter((zone) => holder(state, zone) === seat);

/** What this seat has of the map, or nothing. It changes only when a piece is handed on, so it is drawn once. */
export function mapFor(state: Readonly<State>, seat: number): Picture | undefined {
  const { maze } = state;
  const zones = pieces(state, seat);
  if (zones.length === 0) return undefined;
  let pages = drawn.get(maze);
  if (!pages) {
    pages = new Map();
    drawn.set(maze, pages);
  }
  const name = zones.map((z) => maze.zones.indexOf(z)).join();
  let page = pages.get(name);
  if (!page) {
    page = drawMap(
      maze,
      zones,
      state.players.map((p) => p.seat),
    );
    pages.set(name, page);
  }
  return page;
}

/** Every line has the same width on the phone, so a thick one is made of two. */
export function drawMap(m: Maze, zones: readonly Zone[], seats: readonly number[]): Picture {
  const page: Page = { strokes: [], colors: [] };
  const colors = [INK, TEAR, EXIT];
  const left = Math.min(...zones.map((z) => z.x));
  const top = Math.min(...zones.map((z) => z.y));
  const w = Math.max(...zones.map((z) => z.x + z.w)) - left;
  const h = Math.max(...zones.map((z) => z.y + z.h)) - top;
  const size = (1 - 2 * EDGE) / Math.max(w, h);
  const [ox, oy] = [(1 - w * size) / 2, (1 - h * size) / 2];
  const line = (color: number, ...points: number[]) => {
    page.strokes.push(points.map((v, i) => (i % 2 === 0 ? ox + (v - left) * size : oy + (v - top) * size)));
    page.colors.push(color);
  };
  const mine = (cell: number) => zones.includes(zoneAt(m, cell));

  const marked = new Set([m.exit, ...m.holes, ...m.keys]);
  for (const z of zones) {
    tear(z, m, 0.03 / size, line);
    for (let y = z.y; y < z.y + z.h; y++)
      for (let x = z.x; x < z.x + z.w; x++) if (!marked.has(y * m.w + x)) line(1, x + 0.5, y + 0.5);
  }

  const thick = 0.006 / size;
  const stroke = (ax: number, ay: number, bx: number, by: number) => {
    const [px, py] = ax === bx ? [thick, 0] : [0, thick];
    line(0, ax - px, ay - py, bx - px, by - py, bx + px, by + py, ax + px, ay + py);
  };
  const done = new Set<number>();
  for (const z of zones)
    for (let y = z.y; y < z.y + z.h; y++)
      for (let x = z.x; x < z.x + z.w; x++) {
        const cell = y * m.w + x;
        if (x === 0) stroke(0, y, 0, y + 1);
        if (x === m.w - 1) stroke(m.w, y, m.w, y + 1);
        if (y === 0 && cell !== m.exit) stroke(x, 0, x + 1, 0);
        if (y === m.h - 1) stroke(x, m.h, x + 1, m.h);
        for (let d = 0; d < 4; d++) {
          if ((d === 0 && x === m.w - 1) || (d === 1 && y === m.h - 1) || (d === 2 && x === 0) || (d === 3 && y === 0))
            continue;
          const wall = wallOn(m, cell, d);
          if (m.walls[wall] === 0 || done.has(wall)) continue;
          done.add(wall);
          stroke(...wallEnds(m, wall));
        }
      }

  for (const cell of m.holes) if (mine(cell)) hole(middle(m, cell), line);
  if (mine(m.exit)) exit(middle(m, m.exit), line);
  m.keys.forEach((cell, i) => {
    if (!mine(cell)) return;
    const { color } = seatLook(seats[i] as number);
    // White would be lost on the paper. Its dark outline stays.
    const paint = seats[i] === 7 ? -1 : colors.push(color) - 1;
    key(middle(m, cell), seats[i] as number, paint, 0.015 / size, line);
  });
  return { ink: packDrawing(page), colors };
}

type Line = (color: number, ...points: number[]) => void;
interface Spot {
  x: number;
  y: number;
}

/** The ragged edge of the paper, only where the map goes on. */
function tear(z: Zone, m: Maze, deep: number, line: Line): void {
  const rag = (n: number) => deep * (0.4 + 0.6 * Math.abs(Math.sin(n * 7.3 + z.x * 3 + z.y * 5)));
  const side = (long: number, at: (along: number, out: number) => [number, number]) => {
    const points: number[] = [];
    for (let n = 0; n <= long * 4; n++) points.push(...at(n / 4, n % 2 === 0 ? rag(n) : -rag(n) * 0.4));
    line(1, ...points);
  };
  if (z.y > 0) side(z.w, (a, out) => [z.x + a, z.y - out]);
  if (z.y + z.h < m.h) side(z.w, (a, out) => [z.x + a, z.y + z.h + out]);
  if (z.x > 0) side(z.h, (a, out) => [z.x - out, z.y + a]);
  if (z.x + z.w < m.w) side(z.h, (a, out) => [z.x + z.w + out, z.y + a]);
}

/** A whirl with a ring around it. */
function hole({ x, y }: Spot, line: Line): void {
  const points: number[] = [];
  for (let n = 0; n <= 44; n++) {
    const a = (n / 44) * Math.PI * 6;
    const r = Math.min(0.3, 0.04 + (n / 32) * 0.26);
    points.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  line(0, ...points);
}

/** An arrow that leaves through the gap in the wall. */
function exit({ x, y }: Spot, line: Line): void {
  for (const side of [-0.03, 0.03]) line(2, x + side, y + 0.34, x + side, y - 0.42);
  for (const low of [0, 0.06]) line(2, x - 0.24, y - 0.16 + low, x, y - 0.42 + low, x + 0.24, y - 0.16 + low);
}

/** The owner's shape as the head, filled ring by ring, with a shaft and two teeth. */
function key({ x, y }: Spot, seat: number, paint: number, pen: number, line: Line): void {
  const shape = shapePoints(seatLook(seat).shape);
  const big = 0.24;
  const ring = (color: number, r: number) =>
    line(color, ...[...shape, shape[0] as [number, number]].flatMap(([a, b]) => [x + a * r, y - 0.13 - b * r]));
  const shaft = (color: number, side: number) => line(color, x + side, y + 0.1, x + side, y + 0.4);
  shaft(0, 0);
  line(0, x, y + 0.4, x + 0.16, y + 0.4);
  line(0, x, y + 0.27, x + 0.13, y + 0.27);
  if (paint >= 0) for (let r = big - pen * 0.7; r > 0; r -= pen * 0.7) ring(paint, r);
  ring(0, big);
}
