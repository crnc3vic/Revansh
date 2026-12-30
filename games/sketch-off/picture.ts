import {
  arrow,
  bubble,
  DOODLES,
  frame,
  HUE,
  hand,
  line,
  no,
  type Picture,
  phone,
  player,
  put,
  rect,
  star,
  THINGS,
  yes,
} from "@gamerr/kit/picture";

const canvas = (x: number, y: number, ...on: string[]) =>
  rect(x - 112, y - 82, 224, 164, HUE.gold, 6) + rect(x - 98, y - 68, 196, 136, HUE.paper) + put(x, y, 1, 0, ...on);

export const picture: Picture = [
  frame(
    "#6b1d3a",
    put(300, 60, 1.3, 0, THINGS.fish()),
    arrow(230, 60, 160, 90, { width: 9 }),
    arrow(370, 60, 440, 90, { width: 9 }),
    phone(
      135,
      235,
      1.2,
      -4,
      rect(-47, -84, 94, 168, HUE.paper, 6),
      put(0, -10, 0.95, 0, line(DOODLES.fish, HUE.ink, 5)),
    ),
    phone(
      465,
      235,
      1.2,
      4,
      rect(-47, -84, 94, 168, HUE.paper, 6),
      line("M-40-10Q-24-40 0-34T24-6L40-26V20L24 0Q0 30-20 20T-40-10M-22-16v2", HUE.ink, 5),
    ),
    hand(158, 270, -20),
    hand(442, 270, 20),
    player(0, 262, 330, { size: 0.8, look: [-0.8, 0] }),
    player(1, 342, 330, { size: 0.8, look: [0.8, 0] }),
  ),
  frame(
    "#6b1d3a",
    canvas(160, 115, line("M-76 4Q-12-68 44 0Q64-32 80-40Q68 4 80 40Q56 24 44 0Q-16 64-76 4M-40-12v2", HUE.ink, 7)),
    canvas(440, 115, line("M-80-10Q-48-60 0-54T48-6L80-36V40L48 0Q0 50-40 40T-80-10M-44-22v2", HUE.ink, 7)),
    player(2, 90, 325, { mood: "happy", size: 1.1, look: [0.5, -0.8] }),
    bubble(205, 265, 130, 84, [130, 305]),
    put(205, 265, 1, 0, THINGS.fish()),
    yes(268, 228),
    star(240, 350, 1.1),
    player(3, 390, 325, { size: 1.1, look: [0.5, -0.8] }),
    bubble(505, 265, 130, 84, [428, 305]),
    put(505, 265, 0.9, 0, THINGS.house()),
    no(568, 228),
  ),
];
