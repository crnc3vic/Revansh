import {
  area,
  arrow,
  burst,
  dot,
  frame,
  HUE,
  hand,
  line,
  type Picture,
  player,
  put,
  rect,
  star,
} from "@gamerr/kit/picture";

const cactus = (x: number, y: number, size = 1) =>
  put(
    x,
    y,
    size,
    0,
    rect(-16, -92, 32, 74, HUE.leaf, 16),
    line("M-34-62v14q0 10 18 10M34-74v16q0 10-18 10", HUE.leaf, 15),
    area("M-28-22H28L20 8H-20z", HUE.coral),
  );
const drawer = (x: number, y: number) =>
  rect(x - 62, y - 130, 124, 130, HUE.wood, 6) +
  rect(x - 52, y - 118, 104, 48, HUE.ink, 4) +
  rect(x - 56, y - 60, 112, 50, HUE.bark, 4) +
  dot(x, y - 35, 8, HUE.gold);
const shelf = (x: number, y: number, w: number) => rect(x, y, w, 24, HUE.wood, 5);

export const picture: Picture = [
  frame(
    "#54688f",
    shelf(0, 320, 180),
    shelf(420, 320, 180),
    drawer(520, 320),
    shelf(215, 270, 150),
    player(0, 80, 274),
    cactus(290, 140),
    hand(306, 110, -30),
    arrow(290, 165, 290, 250, { color: HUE.gold }),
    line("M246 262v-90M334 262v-90", HUE.paper, 5, "2 14"),
  ),
  frame(
    "#54688f",
    shelf(0, 320, 180),
    shelf(420, 320, 180),
    drawer(520, 320),
    shelf(215, 270, 150),
    cactus(290, 262),
    arrow(80, 250, 435, 180, { bend: 105, dash: "2 24" }),
    player(0, 520, 160, { mood: "happy", size: 1.1 }),
    star(430, 80, 1.4),
    player(1, 215, 215, { mood: "out", turn: -30 }),
    burst(252, 196, 24),
    player(2, 325, 355, { mood: "out", turn: 150, size: 0.9 }),
  ),
];
