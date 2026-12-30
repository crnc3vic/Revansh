/**
 * Draws the two frames that explain a game when it opens: what a player does, and what wins. Flat shapes in the
 * colours of the logo, without words, because one picture serves every language. Only digits, signs and
 * letters that belong to the game itself are written.
 *
 * Every function returns SVG. A frame is 600 wide and 400 high.
 */
import { seatLook, shapePath } from "./players.ts";

/** What a player does, and what wins. A game exports it from `picture.ts`. */
export type Picture = readonly [doing: string, winning: string];

export const HUE = {
  ink: "#1d0a29",
  dusk: "#38174b",
  plum: "#522a6b",
  haze: "#8d6aa6",
  paper: "#fff1de",
  sand: "#ecd8c0",
  gold: "#ffc43d",
  coral: "#ff6b3d",
  mint: "#3fdcae",
  pink: "#ff4a7d",
  wood: "#a9623a",
  bark: "#6e3b2a",
  leaf: "#2f8f63",
  water: "#1d7f92",
  steel: "#a9b4c8",
} as const;

export const frame = (ground: string, ...parts: string[]): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400"><rect width="600" height="400" fill="${ground}"/>${parts.join("")}</svg>`;

/** Moves, scales and turns what is drawn around 0, 0. */
export const put = (x: number, y: number, scale: number, turn: number, ...parts: string[]): string =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})">${parts.join("")}</g>`;

export const rect = (x: number, y: number, w: number, h: number, fill: string, round = 0): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${fill}"/>`;
export const dot = (x: number, y: number, r: number, fill: string): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const oval = (x: number, y: number, rx: number, ry: number, fill: string): string =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
export const area = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;
export const line = (d: string, color: string, width = 8, dash = ""): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash && ` stroke-dasharray="${dash}"`}/>`;
/** Digits, a sign such as "?", or one letter. Never a sentence. */
export const sign = (x: number, y: number, text: string, size: number, fill: string): string =>
  `<text x="${x}" y="${y + size * 0.36}" font-size="${size}" font-weight="900" font-family="Arial, sans-serif" text-anchor="middle" fill="${fill}">${text}</text>`;

type Mood = "calm" | "happy" | "angry" | "scared" | "out";
interface PlayerLook {
  size?: number;
  mood?: Mood;
  /** Where the eyes look, from -1 to 1. */
  look?: readonly [number, number];
  turn?: number;
}

/** A player is the shape of a seat with eyes, as on the dance floor of the lobby. About 92 wide at size 1. */
export function player(seat: number, x: number, y: number, options: PlayerLook = {}): string {
  const { size = 1, mood = "calm", look = [0.5, 0], turn = 0 } = options;
  const { color, shape } = seatLook(seat);
  const low = { triangle: 14, drop: 12, star: 2 }[shape as string] ?? -4;
  const eye = (side: number) => {
    const ex = side * 12;
    if (mood === "out") return line(`M${ex - 6} ${low - 6}l12 12m0-12l-12 12`, HUE.ink, 5);
    const lid =
      mood === "angry" ? area(`M${ex - 13} ${low - 14}h26v${side < 0 ? 15 : 5}l-26 ${side * 10}z`, color) : "";
    return (
      dot(ex, low, 11, "#fff") + dot(ex + look[0] * 5, low + look[1] * 5, mood === "scared" ? 4 : 5.5, HUE.ink) + lid
    );
  };
  const mouth =
    mood === "happy"
      ? line(`M-9 ${low + 17}q9 9 18 0`, HUE.ink, 5)
      : mood === "scared"
        ? oval(0, low + 20, 5, 6, HUE.ink)
        : "";
  return put(
    x,
    y,
    size,
    turn,
    `<path d="${shapePath(shape)}" fill="${color}" transform="scale(4.6) translate(-12 -12)"/>`,
    eye(-1),
    eye(1),
    mouth,
  );
}

/** A gloved hand. The tip of its finger is at x, y, and it points up at turn 0. */
export const hand = (x: number, y: number, turn = -25, size = 1): string =>
  put(
    x,
    y,
    size,
    turn,
    rect(-26, 44, 62, 58, "#fff", 22),
    rect(-11, -4, 24, 76, "#fff", 12),
    line("M15 52v18M27 56v16", HUE.haze, 4),
    rect(-22, 98, 54, 22, HUE.pink, 8),
  );

interface ArrowLook {
  /** How far the middle is pushed to the left of the way. */
  bend?: number;
  color?: string;
  width?: number;
  dash?: string;
}

export function arrow(x1: number, y1: number, x2: number, y2: number, options: ArrowLook = {}): string {
  const { bend = 0, color = HUE.paper, width = 12, dash } = options;
  const far = Math.hypot(x2 - x1, y2 - y1) || 1;
  const mx = (x1 + x2) / 2 + ((y2 - y1) / far) * bend * 2;
  const my = (y1 + y2) / 2 - ((x2 - x1) / far) * bend * 2;
  const end = Math.hypot(x2 - mx, y2 - my) || 1;
  const [ux, uy] = [(x2 - mx) / end, (y2 - my) / end];
  const n = (v: number) => v.toFixed(1);
  const [bx, by] = [x2 - ux * width * 2, y2 - uy * width * 2];
  const wing = width * 1.7;
  return (
    line(`M${x1} ${y1}Q${n(mx)} ${n(my)} ${n(bx)} ${n(by)}`, color, width, dash) +
    area(
      `M${n(x2)} ${n(y2)}L${n(bx - uy * wing)} ${n(by + ux * wing)}L${n(bx + uy * wing)} ${n(by - ux * wing)}z`,
      color,
    )
  );
}

/** A phone held upright. Its screen reaches from -55, -95 to 55, 95. */
export const phone = (x: number, y: number, size: number, turn: number, ...screen: string[]): string =>
  put(x, y, size, turn, rect(-67, -113, 134, 226, HUE.paper, 20), rect(-55, -95, 110, 190, HUE.ink, 6), ...screen);

/** What a phone shows while somebody types: the text in a field, above the keys. */
export const typing = (...field: string[]): string =>
  rect(-47, -84, 94, 76, HUE.paper, 6) +
  put(0, -46, 1, 0, ...field) +
  [0, 1, 2, 3]
    .flatMap((row) => [0, 1, 2, 3].map((i) => rect(-46 + i * 24, 6 + row * 21, 20, 16, HUE.haze, 4)))
    .join("");

interface PadLook {
  /** What the thumbs do. The pressed part is gold. */
  press?: "a" | "b";
  /** The way in which the stick is pushed, from -1 to 1. */
  push?: readonly [number, number];
  /** The pad has a second button. */
  two?: boolean;
  size?: number;
}

/** A phone held sideways, with the stick and the buttons where the thumbs find them. 260 wide at size 1. */
export const pad = (x: number, y: number, { press, push = [0, 0], two = false, size = 1 }: PadLook = {}): string => {
  const button = (bx: number, by: number, r: number, on: boolean) =>
    (on ? dot(bx, by, r + 9, HUE.paper) : "") + dot(bx, by, r, on ? HUE.gold : HUE.haze);
  const moved = push[0] !== 0 || push[1] !== 0;
  return put(
    x,
    y,
    size,
    0,
    rect(-130, -72, 260, 144, HUE.paper, 22),
    rect(-114, -60, 228, 120, HUE.ink, 8),
    dot(-60, 0, 44, HUE.plum),
    dot(-60 + push[0] * 22, push[1] * 22, 25, moved ? HUE.gold : HUE.haze),
    two ? button(76, 22, 25, press === "a") + button(28, -24, 22, press === "b") : button(56, 0, 34, press === "a"),
  );
};

/** Points. */
export const star = (x: number, y: number, size = 1): string =>
  put(
    x,
    y,
    size,
    0,
    `<path d="M0-30L9-11L30-8L14 7L19 28L0 17L-19 28L-14 7L-30-8L-9-11z" fill="${HUE.gold}" stroke="${HUE.gold}" stroke-width="7" stroke-linejoin="round"/>`,
  );
/** Stands on the head of whoever wins. x, y is the middle of its lower edge. */
export const crown = (x: number, y: number, size = 1, turn = 0): string =>
  put(
    x,
    y,
    size,
    turn,
    area("M-34 0L-40-42L-18-22L0-50L18-22L40-42L34 0z", HUE.gold),
    ...[
      [-40, -42],
      [0, -50],
      [40, -42],
    ].map(([a = 0, b = 0]) => dot(a, b, 7, HUE.gold)),
  );
export const heart = (x: number, y: number, size = 1): string =>
  put(x, y, size, 0, area("M0 26C-46-6-28-34-10-28Q-3-26 0-17Q3-26 10-28C28-34 46-6 0 26z", HUE.pink));
export const yes = (x: number, y: number, size = 1): string =>
  put(x, y, size, 0, dot(0, 0, 30, HUE.mint), line("M-13 1l9 10l18-21", HUE.ink, 9));
export const no = (x: number, y: number, size = 1): string =>
  put(x, y, size, 0, dot(0, 0, 30, HUE.pink), line("M-11-11l22 22m0-22l-22 22", "#fff", 9));

/** A speech bubble around x, y. Its tail ends at `to`. */
export function bubble(x: number, y: number, w: number, h: number, to: [number, number], fill: string = HUE.paper) {
  const [dx, dy] = [to[0] - x, to[1] - y];
  const beside = Math.abs(dy) <= h / 2;
  const tail = beside
    ? `M${x + (Math.sign(dx) * w) / 2} ${y - 14}L${to[0]} ${to[1]}L${x + (Math.sign(dx) * w) / 2} ${y + 14}z`
    : `M${x + clamp(dx * 0.6, w / 2 - 34) - 16} ${y}L${to[0]} ${to[1]}L${x + clamp(dx * 0.6, w / 2 - 34) + 16} ${y}z`;
  return area(tail, fill) + rect(x - w / 2, y - h / 2, w, h, fill, 18);
}
const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));

/** Stands for a text: grey lines around x, y. */
export const text = (x: number, y: number, w: number, rows = 1, color: string = HUE.haze): string =>
  Array.from({ length: rows }, (_, i) =>
    rect(x - w / 2, y - 6 + (i - (rows - 1) / 2) * 22, i > 0 && i === rows - 1 ? w * 0.6 : w, 12, color, 6),
  ).join("");

/** Where something hits. */
export const burst = (x: number, y: number, r: number, color: string = HUE.gold): string => {
  const points = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    const far = i % 2 ? r * 0.6 : r;
    return `${(x + Math.cos(a) * far).toFixed(1)} ${(y + Math.sin(a) * far).toFixed(1)}`;
  });
  return area(`M${points.join("L")}z`, color);
};

export const flag = (x: number, y: number, size = 1): string =>
  put(
    x,
    y,
    size,
    0,
    rect(-5, -150, 10, 150, HUE.paper, 5),
    rect(5, -148, 96, 64, "#fff"),
    ...[0, 1, 2, 3, 4, 5].map((i) => rect(5 + i * 16, -148 + (i % 2) * 32, 16, 32, HUE.ink)),
  );

/** Things that stand for words. Each is about 80 wide around 0, 0. */
export const THINGS = {
  fish: (color: string = HUE.coral): string =>
    area("M-40 0Q-8-34 22 0L40-20V20L22 0Q-8 34-40 0z", color) + dot(-20, -4, 5, HUE.ink),
  house: (color: string = HUE.coral): string =>
    rect(-27, -6, 54, 40, HUE.gold) + area("M-40-4L0-38L40-4z", color) + rect(-8, 10, 16, 24, HUE.ink),
  sun: (color: string = HUE.gold): string => burst(0, 0, 40, color) + dot(0, 0, 20, HUE.coral),
  tree: (color: string = HUE.leaf): string => rect(-7, 8, 14, 30, HUE.bark) + dot(0, -10, 28, color),
} as const;

/** The same as an unsteady drawing by hand. */
export const DOODLES = {
  fish: "M-38 2Q-6-34 22 0Q32-16 40-20Q34 2 40 20Q28 12 22 0Q-8 32-38 2M-20-6v2",
  house: "M-28 34V-4L-40 0L2-38L38-2L28-4L30 34zM-6 34V12H10V34",
  sun: "M-18 2Q-16-20 2-18Q20-16 18 2Q16 20-2 18Q-18 16-18 2M0-30v-10M0 30v10M-30 0h-10M30 0h10M21-21l7-8M-21 21l-7 8M21 21l8 7M-21-21l-8-7",
} as const;
