import {
  arrow,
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
  star,
  yes,
} from "@gamerr/kit/picture";

const SKY = "#3f7f92";
const STONE = "#d8d2c4";

/** One vote. Its feet are at x, y. */
const pigeon = (x: number, y: number, size = 1) =>
  put(
    x,
    y,
    size,
    0,
    line("M-5 0v-9M5 0v-9", HUE.coral, 3),
    oval(0, -20, 22, 13, HUE.steel),
    oval(-6, -20, 13, 7, "#5c6773"),
    dot(17, -35, 9, HUE.steel),
    dot(19, -37, 2.4, HUE.ink),
    line("M25 -34h7", HUE.gold, 4),
  );
const ground = rect(0, 344, 600, 56, "#cdb892");
/** An answer about the own votes: many, a few or none. */
const guess = (y: number, birds: number, fill: string) =>
  rect(-46, y - 23, 92, 46, fill, 10) +
  Array.from({ length: birds }, (_, i) => pigeon((i - (birds - 1) / 2) * 27 - 3, y + 14, 0.6)).join("");
const plinth = (x: number, y: number) => rect(x - 52, y, 104, 16, STONE, 3) + rect(x - 40, y + 16, 80, 70, STONE);

export const picture: Picture = [
  // A secret vote on the phone becomes a pigeon on a friend.
  frame(
    SKY,
    ground,
    phone(
      140,
      215,
      1.5,
      0,
      player(1, 0, -48, { size: 0.6 }),
      rect(-46, -18, 92, 62, HUE.mint, 12),
      player(2, 0, 13, { size: 0.6 }),
      player(3, 0, 72, { size: 0.5 }),
    ),
    hand(168, 246, -25),
    arrow(262, 170, 372, 88, { bend: 24, color: HUE.gold }),
    plinth(450, 262),
    player(2, 450, 214, { size: 1.15 }),
    pigeon(450, 160, 1.3),
    pigeon(545, 348, 1.1),
  ),
  // The points are for whoever knew how many would come.
  frame(
    SKY,
    ground,
    plinth(190, 280),
    player(0, 190, 232, { size: 1.15, mood: "happy" }),
    pigeon(190, 178, 1.2),
    pigeon(92, 348, 1.1),
    pigeon(282, 348, 1.1),
    phone(430, 215, 1.35, 6, guess(-56, 3, HUE.mint), guess(0, 1, HUE.plum), guess(56, 0, HUE.plum)),
    yes(515, 75, 1.2),
    star(550, 300, 1.2),
  ),
];
