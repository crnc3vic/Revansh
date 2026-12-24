/** One page that somebody draws on. Plain data, so it can live inside a game's state. */
export interface Drawing {
  /** Lines as x, y pairs from 0 to 1, with y pointing down. */
  strokes: number[][];
  /** The colour of each line, as a place in the palette of the game. */
  colors: number[];
  /** Numbers in all strokes together. */
  ink: number;
  /** Messages from the pen since the page was last empty. */
  pieces: number;
  /** How often the artist started again. */
  clears: number;
}

/** Numbers kept for one page. About 90 seconds of constant drawing. */
export const MAX_INK = 6000;
/** Points closer than this to the last one are dropped. */
const MIN_STEP = 0.004;

export const emptyDrawing = (): Drawing => ({ strokes: [], colors: [], ink: 0, pieces: 0, clears: 0 });

/**
 * Whether these points go on where the last line ended. A phone sends a long line in pieces, and each piece
 * begins where the one before ended.
 */
export function continuesLine(page: Readonly<Drawing>, points: readonly number[]): boolean {
  const last = page.strokes.at(-1);
  return last !== undefined && last.at(-2) === points[0] && last.at(-1) === points[1];
}

/** Adds the points of a `stroke` action. No points clear the page. Returns false when the page was empty already. */
export function addStroke(page: Drawing, points: readonly number[], color = 0): boolean {
  if (points.length === 0) {
    if (page.strokes.length === 0) return false;
    Object.assign(page, { strokes: [], colors: [], ink: 0, pieces: 0, clears: page.clears + 1 });
    return true;
  }
  page.pieces++;
  if (page.ink >= MAX_INK) return true;
  const goesOn = continuesLine(page, points);
  const line = goesOn ? (page.strokes.at(-1) as number[]) : [];
  if (!goesOn) {
    page.strokes.push(line);
    page.colors.push(color);
  }
  const start = line.length;
  for (let i = goesOn ? 2 : 0; i < points.length; i += 2) {
    const x = points[i] as number;
    const y = points[i + 1] as number;
    const end = i + 2 >= points.length;
    const far = line.length < 2 ? 1 : Math.hypot(x - (line.at(-2) as number), y - (line.at(-1) as number));
    // The end always stays, so that the next piece finds it.
    if (far >= MIN_STEP || (end && far > 0)) line.push(x, y);
  }
  page.ink += line.length - start;
  return true;
}

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
/** Characters in one packed drawing. It has to fit into one message, with the words around it. */
const MAX_PACKED = 13_000;

/** A phone's screen is made many times a second, so a drawing that did not grow is packed only once. */
const packed = new WeakMap<object, { size: string; text: string }>();

/** A drawing as a short text for a phone: for each line a comma, its colour, and two characters for each number. */
export function packDrawing(page: Readonly<Pick<Drawing, "strokes" | "colors">>): string {
  const size = `${page.strokes.length} ${page.strokes.at(-1)?.length}`;
  const known = packed.get(page);
  if (known?.size === size) return known.text;
  let text = "";
  for (const [i, line] of page.strokes.entries()) {
    if (text.length + line.length * 2 > MAX_PACKED) break;
    text += `,${page.colors[i] ?? 0}`;
    for (const v of line) {
      const n = Math.round(v * 1000);
      text += (DIGITS[n >> 6] as string) + (DIGITS[n & 63] as string);
    }
  }
  packed.set(page, { size, text });
  return text;
}

export function unpackDrawing(text: string): Pick<Drawing, "strokes" | "colors"> {
  const lines = text.split(",").slice(1);
  return {
    colors: lines.map((line) => Number(line[0])),
    strokes: lines.map((line) =>
      Array.from(
        { length: (line.length - 1) >> 1 },
        (_, i) => (DIGITS.indexOf(line[i * 2 + 1] as string) * 64 + DIGITS.indexOf(line[i * 2 + 2] as string)) / 1000,
      ),
    ),
  };
}

/**
 * Draws lines on a square canvas of `size` pixels, in the order in which they were drawn. `points` stops after so
 * many points, to show how a drawing came to be.
 */
export function paintDrawing(
  c: CanvasRenderingContext2D,
  page: Readonly<Pick<Drawing, "strokes" | "colors">>,
  size: number,
  colors: readonly string[],
  points = Number.POSITIVE_INFINITY,
): void {
  c.lineWidth = size * 0.015;
  c.lineCap = c.lineJoin = "round";
  let left = points;
  for (const [i, line] of page.strokes.entries()) {
    if (left <= 0) return;
    const count = Math.min(line.length / 2, left);
    left -= count;
    c.strokeStyle = colors[page.colors[i] ?? 0] ?? "#1b1a17";
    c.beginPath();
    c.moveTo((line[0] as number) * size, (line[1] as number) * size);
    // A line without any length is not drawn, and a tap should leave a dot.
    if (count === 1) c.lineTo((line[0] as number) * size + 0.01, (line[1] as number) * size);
    for (let k = 1; k < count; k++) c.lineTo((line[k * 2] as number) * size, (line[k * 2 + 1] as number) * size);
    c.stroke();
  }
}

/**
 * Turns the short text of a doodle into strokes of x, y pairs from 0 to 1. Shapes are separated by
 * semicolons, on a page of 100 by 100 with y pointing down:
 * `L` straight line through points, `S` smooth line, `C` closed smooth line, `P` dot,
 * `O` ellipse as middle x, middle y, radius and, if different, second radius.
 */
export function readDoodle(text: string): number[][] {
  return text.split(";").map((part) => {
    const kind = part[0];
    const numbers = part
      .slice(1)
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (kind === "O") {
      const [x, y, rx, ry = rx] = numbers as [number, number, number, number | undefined];
      const count = Math.max(10, Math.round((rx + ry) * 0.7));
      return Array.from({ length: count + 1 }, (_, i) => {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        return [(x + Math.cos(a) * rx) / 100, (y + Math.sin(a) * (ry as number)) / 100];
      }).flat();
    }
    // A dot is a tiny scribble, or nobody would see it from the sofa.
    if (kind === "P") {
      const [x, y] = numbers as [number, number];
      return [x - 0.8, y, x + 0.8, y - 0.6, x + 0.6, y + 0.9, x - 0.7, y + 0.6].map((v) => v / 100);
    }
    const points: [number, number][] = [];
    for (let i = 0; i < numbers.length; i += 2) points.push([numbers[i] as number, numbers[i + 1] as number]);
    const path = kind === "L" ? straight(points) : smooth(points, kind === "C");
    return path.flatMap(([x, y]) => [x / 100, y / 100]);
  });
}

function straight(points: [number, number][]): [number, number][] {
  const out = points.slice(0, 1);
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] as [number, number];
    const [bx, by] = points[i] as [number, number];
    const parts = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 5));
    for (let k = 1; k <= parts; k++) out.push([ax + ((bx - ax) * k) / parts, ay + ((by - ay) * k) / parts]);
  }
  return out;
}

/** A Catmull-Rom curve through every point. */
function smooth(points: [number, number][], closed: boolean): [number, number][] {
  const n = points.length;
  const at = (i: number) => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] as [number, number];
  const out: [number, number][] = [at(0)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const parts = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
    for (let k = 1; k <= parts; k++) {
      const t = k / parts;
      const curve = (p: 0 | 1) =>
        0.5 *
        (2 * b[p] +
          (c[p] - a[p]) * t +
          (2 * a[p] - 5 * b[p] + 4 * c[p] - d[p]) * t * t +
          (3 * b[p] - a[p] - 3 * c[p] + d[p]) * t ** 3);
      out.push([curve(0), curve(1)]);
    }
  }
  return out;
}
