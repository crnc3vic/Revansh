import {
  area,
  arrow,
  bubble,
  dot,
  frame,
  HUE,
  line,
  type Picture,
  phone,
  player,
  put,
  rect,
  sign,
  star,
} from "@gamerr/kit/picture";

const snow = (x: number, y: number) =>
  [0, 60, 120].map((turn) => put(x, y, 1, turn, line("M0-28V28M-8-22l8 8l8-8M-8 22l8-8l8 8", "#9fdcff", 6))).join("");
const flame = (x: number, y: number) =>
  put(
    x,
    y,
    1,
    0,
    area("M0 32C-34 28-28-2-10-14Q-6-2 0-34Q34-4 24 14Q18 30 0 32z", HUE.coral),
    area("M0 30Q-16 20 0 2Q16 20 0 30z", HUE.gold),
  );
const dial = (y: number) =>
  rect(110, y - 34, 380, 68, HUE.paper, 10) +
  Array.from({ length: 13 }, (_, i) => rect(130 + i * 28, y - 24, 4, i % 3 ? 16 : 28, HUE.haze)).join("") +
  snow(58, y) +
  flame(545, y);

export const picture: Picture = [
  frame(
    "#43315f",
    dial(75),
    rect(370, 34, 40, 82, HUE.haze, 6),
    sign(390, 75, "?", 46, "#fff"),
    phone(
      135,
      262,
      1,
      0,
      rect(-46, -12, 92, 24, HUE.paper, 5),
      rect(12, -30, 16, 60, HUE.gold, 5),
      arrow(20, -78, 20, -36, { width: 7, color: HUE.gold }),
    ),
    player(0, 265, 300, { size: 1.3 }),
    bubble(430, 230, 150, 110, [320, 290]),
    put(
      430,
      236,
      1,
      0,
      area("M-34-14H22V14Q20 32 0 32H-12Q-34 32-34 14z", HUE.plum),
      line("M24-4q20 0 16 14q-4 10-18 8", HUE.plum, 7),
      line("M-18-26q-8-10 0-18M0-26q-8-10 0-18", HUE.haze, 6),
    ),
    player(2, 500, 345, { size: 0.85, look: [-0.7, -0.4] }),
    player(3, 565, 345, { size: 0.85, look: [-0.7, -0.4] }),
  ),
  frame(
    "#43315f",
    dial(110),
    rect(362, 72, 56, 76, HUE.gold, 6),
    rect(338, 76, 24, 68, "#e58a4e", 0),
    rect(418, 76, 24, 68, "#e58a4e", 0),
    rect(384, 70, 12, 100, HUE.pink, 5),
    dot(390, 174, 20, HUE.pink),
    arrow(200, 196, 350, 196, { width: 11 }),
    player(2, 330, 300, { mood: "happy", look: [0.4, -0.8], size: 1.1 }),
    player(3, 450, 300, { mood: "happy", look: [-0.4, -0.8], size: 1.1 }),
    player(0, 210, 300, { mood: "happy", size: 1.1 }),
    star(325, 38, 0.85),
    star(390, 38, 0.85),
    star(455, 38, 0.85),
  ),
];
