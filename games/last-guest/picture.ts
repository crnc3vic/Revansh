import {
  area,
  arrow,
  crown,
  dot,
  frame,
  HUE,
  hand,
  heart,
  line,
  no,
  oval,
  type Picture,
  phone,
  player,
  put,
  rect,
  yes,
} from "@gamerr/kit/picture";

const door = (x: number, y: number, fill: string) =>
  area(`M${x - 50} ${y}V${y - 130}a50 50 0 0 1 100 0V${y}z`, fill) + dot(x + 30, y - 70, 7, HUE.gold);
const ghost = (x: number, y: number, size = 1) =>
  put(
    x,
    y,
    size,
    0,
    area("M-45 60V-10a45 45 0 0 1 90 0V60l-22-16l-23 16l-23-16z", "#e8e4ff"),
    dot(-14, -8, 8, HUE.ink),
    dot(16, -8, 8, HUE.ink),
    oval(1, 18, 8, 11, HUE.ink),
  );

export const picture: Picture = [
  frame(
    "#2b2350",
    phone(
      125,
      200,
      1.45,
      0,
      rect(-46, -84, 92, 34, HUE.haze, 6),
      ...[0, 1, 2, 3].map((i) => rect(-46, -38 + i * 32, 92, 25, i === 1 ? HUE.gold : HUE.paper, 5)),
    ),
    hand(140, 208, -25),
    arrow(240, 130, 340, 100),
    yes(385, 95, 1.1),
    heart(470, 95, 1.4),
    arrow(240, 260, 340, 290),
    no(385, 295, 1.1),
    door(485, 370, "#7a2438"),
    line("M462 268l14 14m0-14l-14 14M496 268l14 14m0-14l-14 14M466 318q20-18 40 0", HUE.paper, 6),
  ),
  frame(
    "#2b2350",
    rect(0, 310, 600, 90, "#7a2438"),
    door(520, 310, HUE.gold),
    player(0, 420, 260, { size: 1.3, mood: "happy" }),
    crown(420, 194, 1.1),
    line("M345 235h-40M345 265h-60M345 295h-40", HUE.paper, 7),
    player(1, 225, 270, { mood: "scared", size: 1 }),
    ghost(95, 235, 1.4),
  ),
];
