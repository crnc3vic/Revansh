export const CELL = 2;
export const COLUMNS = 24;
export const ROWS = 13;
export const HALF_X = (COLUMNS * CELL) / 2;
export const HALF_Z = (ROWS * CELL) / 2;

/** A box, or with `cut` a box of which one corner is sliced off along the diagonal. */
export interface Block {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Direction of the slanted side, as signs of x and z. 0, 0 for a full box. */
  cx: number;
  cz: number;
  /** Middle, and distance from there to the corners. For quick rejection. */
  mx: number;
  mz: number;
  far: number;
}

export type YardId = "pierOne" | "crossDock" | "bottleneck" | "slipway" | "lights";

export interface Yard {
  id: YardId;
  blocks: Block[];
  /** Eight places to start. */
  starts: { x: number; z: number }[];
  /** Middle of every square that is free and has free squares around it. */
  open: { x: number; z: number }[];
}

/*
 * Each plan is the left half. The right half is the same, turned by 180 degrees, so no place is better.
 * `#` is a container and `s` a start. The letters are ramps, named after the corner that is solid,
 * as on a keyboard: q top left, e top right, z bottom left, c bottom right.
 */
const TURNED: Record<string, string> = { q: "c", c: "q", e: "z", z: "e" };
const SLANT: Record<string, [number, number]> = { q: [1, 1], e: [-1, 1], z: [1, -1], c: [-1, -1] };

function build(id: YardId, plan: string): Yard {
  const left = plan.trim().split(/\s+/);
  const rows = left.map((row, r) => {
    const across = [...(left[ROWS - 1 - r] as string)].reverse().map((c) => TURNED[c] ?? c);
    return row + across.join("");
  });
  const blocks: Block[] = [];
  const starts: Yard["starts"] = [];
  const open: Yard["open"] = [];
  const middle = (c: number, r: number) => ({ x: (c + 0.5) * CELL - HALF_X, z: (r + 0.5) * CELL - HALF_Z });
  const solid = (c: number, r: number) => /[#qezc]/.test(rows[r]?.[c] ?? ".");
  rows.forEach((row, r) => {
    for (let c = 0; c < COLUMNS; c++) {
      const mark = row[c] as string;
      const slant = SLANT[mark];
      const first = c;
      // Neighbouring containers are one long container, along the row or else down the column.
      const down = mark === "#" && row[c + 1] !== "#" && row[c - 1] !== "#";
      const full = (at: number) => rows[at]?.[c] === "#" && rows[at]?.[c + 1] !== "#" && rows[at]?.[c - 1] !== "#";
      if (down && full(r - 1)) continue;
      let last = r;
      if (down) while (full(last + 1)) last++;
      if (mark === "#") while (row[c + 1] === "#") c++;
      if (mark === "#" || slant) {
        const x0 = first * CELL - HALF_X;
        const x1 = (c + 1) * CELL - HALF_X;
        const z0 = r * CELL - HALF_Z;
        const z1 = (last + 1) * CELL - HALF_Z;
        blocks.push({
          x0,
          z0,
          x1,
          z1,
          mx: (x0 + x1) / 2,
          mz: (z0 + z1) / 2,
          far: Math.hypot(x1 - x0, z1 - z0) / 2,
          cx: slant?.[0] ?? 0,
          cz: slant?.[1] ?? 0,
        });
        continue;
      }
      if (mark === "s") starts.push(middle(c, r));
      const around = [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => solid(c + i, r + j)));
      if (!around && c > 0 && c < COLUMNS - 1 && r > 0 && r < ROWS - 1) open.push(middle(c, r));
    }
  });
  return { id, blocks, starts, open };
}

export const YARDS: readonly Yard[] = [
  build(
    "pierOne",
    `............
     .s........s.
     ............
     ...####...#.
     ..........#.
     ............
     .s....cz....
     ......eq....
     ...#........
     ...#..####..
     ............
     .s..........
     ............`,
  ),
  build(
    "crossDock",
    `............
     .s....s.....
     ............
     ...cz....##.
     ...##.......
     ............
     .......#...#
     .......#....
     ............
     ...##....##.
     ...eq.......
     .s....s.....
     ............`,
  ),
  build(
    "bottleneck",
    `............
     .s.....#..s.
     .......#....
     ...c#.......
     ...#q.......
     ..........c#
     .s........##
     ..........e#
     ............
     ...#z.......
     ...e#..#....
     .s.....#....
     ............`,
  ),
  build(
    "slipway",
    `............
     .s.......s..
     ............
     ....#.....#.
     ...c#.....#.
     ...#q.......
     .s.......c#.
     .........#q.
     ...#z.......
     ...e#.......
     ....#..##...
     .s..........
     ............`,
  ),
];

/** The decider is played here, with a free middle. */
export const LIGHTS = build(
  "lights",
  `............
   ............
   ............
   ......cz....
   ......eq....
   ............
   .s..........
   ............
   ......cz....
   ......eq....
   ............
   ............
   ............`,
);
