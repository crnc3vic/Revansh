import { arrow, crown, dot, frame, HUE, hand, line, type Picture, phone, player, put, rect } from "@gamerr/kit/picture";

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [0, -1],
    [0, 1],
  ],
  3: [
    [0, -1],
    [0, 0],
    [0, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
};
const card = (x: number, y: number, turn: number, pips: number, fill: string, size = 1) =>
  put(
    x,
    y,
    size,
    turn,
    rect(-31, -45, 62, 90, HUE.ink, 9),
    rect(-28, -42, 56, 84, fill, 7),
    ...(PIPS[pips] ?? []).map(([a, b]) => dot(a * 13, b * 23, 8, HUE.ink)),
  );
const clock = (x: number, y: number, r: number) =>
  dot(x, y, r, HUE.wood) +
  dot(x, y, r * 0.86, HUE.paper) +
  Array.from({ length: 12 }, (_, i) => put(x, y, 1, i * 30, rect(-3, -r * 0.8, 6, r * 0.14, HUE.haze, 3))).join("");

export const picture: Picture = [
  frame(
    "#28404a",
    clock(425, 200, 165),
    line("M425 200V92", HUE.ink, 12),
    dot(425, 200, 15, HUE.ink),
    card(425, 250, 6, 3, HUE.gold, 1.15),
    phone(
      130,
      200,
      1.45,
      0,
      card(-24, -40, -8, 1, HUE.haze, 0.8),
      card(26, -40, 8, 4, HUE.haze, 0.8),
      card(0, 42, 0, 3, HUE.gold),
    ),
    hand(146, 276, -20),
    arrow(238, 230, 365, 250, { bend: 24, color: HUE.gold }),
  ),
  frame(
    "#28404a",
    player(0, 160, 230, { size: 1.6, mood: "happy" }),
    crown(160, 150, 1.4),
    line("M70 340h180", HUE.paper, 6, "2 16"),
    player(1, 440, 170, { size: 1.3, mood: "scared" }),
    ...[-2, -1, 0, 1, 2].map((i) => card(440 + i * 42, 300 + Math.abs(i) * 9, i * 11, ((i + 2) % 4) + 1, HUE.paper)),
  ),
];
