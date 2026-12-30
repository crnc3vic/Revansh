import {
  area,
  arrow,
  dot,
  frame,
  HUE,
  hand,
  oval,
  type Picture,
  phone,
  player,
  put,
  rect,
  star,
} from "@gamerr/kit/picture";

const hex = (x: number, y: number, r: number, fill: string) =>
  put(x, y, r / 10, 0, area("M0-10L8.66-5V5L0 10L-8.66 5V-5z", fill));
const flower = (x: number, y: number, color: string) =>
  [0, 72, 144, 216, 288].map((turn) => put(x, y, 1, turn, oval(0, -14, 9, 12, color))).join("") +
  dot(x, y, 8, HUE.gold);
const bed = (x: number, y: number, color: string) =>
  hex(x, y, 66, "#6e3b2a") + flower(x, y - 26, color) + flower(x - 26, y + 14, color) + flower(x + 26, y + 14, color);

export const picture: Picture = [
  frame(
    "#3c7a45",
    phone(
      170,
      200,
      1.6,
      0,
      ...[
        [0, 0],
        [-34, 0],
        [34, 0],
        [-17, -30],
        [17, -30],
        [-17, 30],
        [17, 30],
      ].map(([x = 0, y = 0]) => hex(x, y, 18, x === 17 && y === -30 ? HUE.gold : "#58a05c")),
      player(0, -34, 0, { size: 0.3 }),
      arrow(-22, -8, 10, -27, { width: 4 }),
      rect(-38, 62, 76, 22, HUE.mint, 6),
    ),
    hand(200, 158, -25),
    hex(420, 250, 72, "#58a05c"),
    bed(490, 122, "#fff"),
    hex(360, 122, 66, "#58a05c"),
    hex(550, 250, 66, "#58a05c"),
    player(0, 420, 250, { size: 1, look: [0.7, -0.9] }),
    arrow(440, 195, 470, 140, { width: 10, color: HUE.gold }),
  ),
  frame(
    "#3c7a45",
    bed(130, 270, "#f2442e"),
    bed(260, 270, "#f2442e"),
    bed(470, 270, "#5d92ff"),
    player(0, 130, 160, { mood: "happy" }),
    player(0, 260, 160, { mood: "happy" }),
    player(1, 470, 160),
    star(130, 70, 1.2),
    star(260, 70, 1.2),
    star(470, 70, 1.2),
  ),
];
