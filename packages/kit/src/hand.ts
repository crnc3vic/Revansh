import { type Drawing, readDoodle } from "./drawing.ts";

/** Points that a bot sends at once. */
const PIECE = 4;
/** Bots draw in every step of the match, so the lines of a doodle are read only once. */
const known = new Map<string, number[][]>();

/** Below this much ink a page that somebody else began is worth nothing. */
const POOR = 60;

export interface HandStyle {
  /** How far shapes are off, 0 to about 0.1. */
  bend: number;
  /** A number from 0 to 1 for each whole number, always the same during one drawing. */
  mood(n: number): number;
}

/**
 * What a bot draws next on this page: the doodle with its own size, tilt and trembling. `due` is the number of points
 * that it could have drawn by now. "later" means that the hand rests, and "done" that the drawing is finished. No points
 * mean that the bot starts again, because it took over a page that was hardly begun.
 */
export function drawByHand(
  page: Readonly<Drawing>,
  doodle: string,
  due: number,
  { bend, mood }: HandStyle,
): { points: number[]; line: number } | "later" | "done" {
  if (page.pieces >= Math.floor(due / PIECE)) return "later";
  const size = 0.74 + mood(101) * 0.22;
  const tilt = (mood(102) - 0.5) * 0.24;
  const flip = mood(103) < 0.4 ? -1 : 1;
  const place = (x: number, y: number, n: number): [number, number] => {
    // Nobody's lines are quite where they should be.
    const px = (x - 0.5 + Math.sin(y * 5 + mood(104) * 6) * bend) * size * flip;
    const py = (y - 0.5 + Math.sin(x * 5 + mood(105) * 6) * bend) * size;
    const shake = 0.006;
    return [
      clean(0.5 + px * Math.cos(tilt) - py * Math.sin(tilt) + (mood(1000 + n * 2) - 0.5) * shake),
      clean(0.5 + px * Math.sin(tilt) + py * Math.cos(tilt) + (mood(1001 + n * 2) - 0.5) * shake),
    ];
  };
  const lines = known.get(doodle) ?? readDoodle(doodle);
  known.set(doodle, lines);
  const [x, y] = place(lines[0]?.[0] as number, lines[0]?.[1] as number, 0);
  const first = page.strokes[0];
  // Somebody else began this page, and their phone dropped. Leave a real drawing alone.
  if (first && (first[0] !== x || first[1] !== y)) return page.ink < POOR ? { points: [], line: 0 } : "done";
  let skip = page.pieces;
  let n = 0;
  for (const [line, all] of lines.entries()) {
    const count = all.length / 2;
    const parts = Math.max(1, Math.ceil((count - 1) / PIECE));
    if (skip < parts) {
      const points: number[] = [];
      // Pieces of one line overlap by a point, as from a phone.
      for (let i = skip * PIECE; i <= Math.min(count - 1, (skip + 1) * PIECE); i++)
        points.push(...place(all[i * 2] as number, all[i * 2 + 1] as number, n + i));
      return { points, line };
    }
    skip -= parts;
    n += count;
  }
  return "done";
}

const clean = (v: number) => Math.min(1, Math.max(0, v));
