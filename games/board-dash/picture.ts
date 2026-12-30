import {
  arrow,
  crown,
  dot,
  frame,
  HUE,
  hand,
  line,
  oval,
  type Picture,
  phone,
  player,
  put,
  rect,
} from "@gamerr/kit/picture";

const PIPS: Record<number, [number, number][]> = {
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
};
const die = (x: number, y: number, size: number, pips: number, fill: string = HUE.paper) =>
  put(
    x,
    y,
    size,
    0,
    rect(-30, -30, 60, 60, fill, 12),
    ...(PIPS[pips] ?? []).map(([a, b]) => dot(a * 15, b * 15, 6, HUE.ink)),
  );
const stone = (x: number, y: number) => oval(x, y, 40, 17, "#a8bdb2");
const lily = (x: number, y: number, size = 1) =>
  put(
    x,
    y,
    size,
    0,
    oval(0, 16, 74, 20, "#58b06b"),
    ...[-60, -30, 60, 30, 0].map((turn) => put(0, 14, 1, turn, oval(0, -34, 15, 34, turn ? "#ff9fcb" : "#ffd0e6"))),
  );

export const picture: Picture = [
  frame(
    "#1f5a50",
    phone(115, 200, 1.35, 0, die(0, -58, 0.8, 2), die(0, 0, 0.95, 3, HUE.gold), die(0, 58, 0.8, 6)),
    hand(140, 206, -30),
    ...[0, 1, 2, 3].map((i) => stone(270 + i * 88, 320)),
    player(0, 270, 268, { size: 0.9 }),
    ...[0, 1, 2].map((i) => arrow(290 + i * 88, 215, 350 + i * 88, 218, { bend: 42, width: 9, color: HUE.gold })),
    line("M534 250V294", HUE.gold, 8, "2 16"),
  ),
  frame(
    "#1f5a50",
    die(178, 80, 1.5, 6),
    line("M178 24l-12 34l24 24l-24 24l12 32", "#1f5a50", 10),
    arrow(130, 120, 90, 205, { width: 9 }),
    arrow(226, 120, 266, 205, { width: 9 }),
    ...[0, 1, 2].map((i) => stone(80 + i * 98, 330)),
    player(1, 80, 280, { size: 0.9 }),
    player(3, 276, 280, { size: 0.9 }),
    lily(480, 340, 1.4),
    player(0, 480, 270, { mood: "happy" }),
    crown(480, 218),
  ),
];
