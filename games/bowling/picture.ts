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
  phone,
  player,
  put,
  rect,
  star,
} from "@gamerr/kit/picture";

const pin = (x: number, y: number, turn = 0) =>
  put(
    x,
    y,
    1,
    turn,
    area("M-9-34a9 10 0 0 1 18 0q-1 12 5 24q9 18-1 42h-26q-10-24-1-42q6-12 5-24z", HUE.paper),
    rect(-9, -20, 18, 6, HUE.coral),
  );

export const picture: Picture = [
  frame(
    "#5b1f3a",
    area("M330 400L385 40H525L580 400z", "#d9964f"),
    line("M430 350C370 250 420 160 455 110", HUE.paper, 8, "2 18"),
    dot(430, 345, 32, "#f2442e"),
    dot(422, 334, 5, HUE.ink),
    dot(438, 334, 5, HUE.ink),
    dot(431, 349, 5, HUE.ink),
    pin(425, 80),
    pin(455, 88),
    pin(485, 80),
    phone(140, 205, 1.4, 0, arrow(0, 72, 18, -72, { bend: 30, color: HUE.gold })),
    hand(140, 306, -10),
  ),
  frame(
    "#5b1f3a",
    area("M40 400L85 40H215L260 400z", "#d9964f"),
    pin(95, 90, -50),
    pin(150, 60, 20),
    pin(205, 100, 60),
    burst(150, 125, 40),
    dot(150, 125, 26, "#f2442e"),
    player(0, 150, 320, { mood: "happy" }),
    star(150, 235, 1.3),
    area("M350 400Q470 230 390 40H510Q600 230 500 400z", "#d9964f"),
    player(1, 430, 320, { mood: "scared" }),
    arrow(330, 190, 420, 190, { color: HUE.pink }),
  ),
];
