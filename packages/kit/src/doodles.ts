import pack from "../content/doodles/doodles.json" with { type: "json" };
import { type Drawing, readDoodle } from "./drawing.ts";
import { type ByLang, eachLang, type Lang } from "./language.ts";

/** A thing that a bot can draw, and recognise in a drawing. */
export interface Doodle {
  /** Links the translations, and tells the TV what it has shown. Never changes. */
  id: string;
  word: string;
  /** 1 is easy to draw, 3 is a challenge. */
  level: number;
  /** Other answers that count. */
  also?: string[];
  /** How a bot draws it. See `readDoodle`. */
  doodle: string;
}

type Words = Pick<Doodle, "word" | "also">;
type Entry = Omit<Doodle, keyof Words> & ByLang<Words>;

const ENTRIES: readonly Entry[] = pack;

export const DOODLES: readonly Doodle[] = ENTRIES.map(({ id, level, doodle, en }) => ({ id, level, doodle, ...en }));

const BY_ID = new Map(ENTRIES.map((entry) => [entry.id, entry]));

/** The word in this language, or in English when the translation is missing. */
export const wordIn = (item: Doodle, lang: Lang): string => BY_ID.get(item.id)?.[lang]?.word ?? item.word;

/** Everything that counts as right, in each language that has the word. */
export const answers = (item: Doodle): ByLang<string[]> =>
  eachLang<Words, string[]>({ ...BY_ID.get(item.id), en: item }, ({ word, also }) => [word, ...(also ?? [])]);

/** Everything that counts as right in one language. */
export const answersIn = (item: Doodle, lang: Lang): string[] => answers(item)[lang] ?? [];

const GRID = 14;

/** What a drawing looks like from far away: a small, soft, dark-and-light picture of its ink, centred and scaled. */
export function glance(strokes: readonly (readonly number[])[]): Float32Array {
  let [left, top, right, bottom] = [1, 1, 0, 0];
  for (const line of strokes) {
    for (let i = 0; i < line.length; i += 2) {
      const x = line[i] as number;
      const y = line[i + 1] as number;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const cells = new Float32Array(GRID * GRID);
  const size = Math.max(right - left, bottom - top, 0.02);
  const put = (x: number, y: number) => {
    const gx = ((x - (left + right) / 2) / size + 0.5) * (GRID - 3) + 1;
    const gy = ((y - (top + bottom) / 2) / size + 0.5) * (GRID - 3) + 1;
    const cx = Math.floor(gx);
    const cy = Math.floor(gy);
    for (const [ox, wx] of [
      [0, 1 - gx + cx],
      [1, gx - cx],
    ] as const) {
      for (const [oy, wy] of [
        [0, 1 - gy + cy],
        [1, gy - cy],
      ] as const) {
        const at = (cy + oy) * GRID + cx + ox;
        cells[at] = Math.min(1, (cells[at] as number) + wx * wy);
      }
    }
  };
  for (const line of strokes) {
    put(line[0] as number, line[1] as number);
    for (let i = 2; i < line.length; i += 2) {
      const [ax, ay, bx, by] = line.slice(i - 2, i + 2) as [number, number, number, number];
      const parts = Math.max(1, Math.ceil((Math.hypot(bx - ax, by - ay) / size) * GRID));
      for (let k = 1; k <= parts; k++) put(ax + ((bx - ax) * k) / parts, ay + ((by - ay) * k) / parts);
    }
  }
  let sum = 0;
  for (const c of cells) sum += c * c;
  const scale = sum > 0 ? 1 / Math.sqrt(sum) : 0;
  return cells.map((c) => c * scale);
}

/** The same for every doodle. Made once, when a bot first needs it. */
let memory: Float32Array[] | null = null;

/** How much each doodle resembles a page, about 0 to 1. Uses only the ink. */
export function resemblance(page: Readonly<Pick<Drawing, "strokes" | "ink">>): number[] {
  memory ??= DOODLES.map((w) => glance(readDoodle(w.doodle)));
  if (page.ink < 12) return memory.map(() => 0);
  const seen = glance(page.strokes);
  return memory.map((m) => {
    let same = 0;
    let mirrored = 0;
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const s = seen[y * GRID + x] as number;
        same += s * (m[y * GRID + x] as number);
        mirrored += s * (m[y * GRID + GRID - 2 - x] ?? 0);
      }
    }
    return Math.max(same, mirrored);
  });
}
