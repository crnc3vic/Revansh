import {
  area,
  arrow,
  dot,
  frame,
  HUE,
  hand,
  line,
  no,
  type Picture,
  phone,
  put,
  rect,
  star,
} from "@gamerr/kit/picture";

/** Its head points up, and the handle hangs down. */
const axe = (color: string) =>
  rect(-7, -20, 14, 100, color, 6) + area("M-8-34h22q26-10 34-26q12 38 0 74q-10-14-34-20h-22z", HUE.steel);
const wood = (x: number, y: number, r: number) =>
  dot(x, y, r, HUE.bark) +
  dot(x, y, r * 0.88, "#e7b77c") +
  dot(x, y, r * 0.6, HUE.wood) +
  dot(x, y, r * 0.3, "#e7b77c");
const bell = (x: number, y: number) =>
  area(
    `M${x - 46} ${y + 30}Q${x - 28} ${y + 14} ${x - 28} ${y - 10}a28 28 0 0 1 56 0Q${x + 28} ${y + 14} ${x + 46} ${y + 30}z`,
    HUE.gold,
  ) +
  dot(x, y + 36, 11, HUE.gold) +
  line(`M${x - 62} ${y - 14}q-12 18 0 38M${x + 62} ${y - 14}q12 18 0 38`, HUE.paper, 7);

export const picture: Picture = [
  frame(
    "#24483f",
    wood(445, 150, 120),
    phone(130, 240, 1.15, 0, arrow(0, 70, 0, -70, { color: HUE.gold })),
    hand(130, 290, -15),
    arrow(215, 180, 330, 130, { bend: 26, dash: "2 26" }),
    put(390, 140, 1, 70, axe("#f2442e")),
  ),
  frame(
    "#24483f",
    wood(300, 220, 150),
    put(265, 190, 1.15, 24, axe("#f2442e")),
    put(470, 300, 1.1, 130, axe("#2f6fed")),
    arrow(395, 200, 455, 235, { bend: 14, color: HUE.pink }),
    no(530, 350),
    star(180, 90, 1.3),
    star(240, 60, 1.3),
    bell(500, 80),
  ),
];
