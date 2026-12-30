import {
  arrow,
  bubble,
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

const goal =
  rect(0, 290, 600, 110, "#4f9a6a") +
  line("M110 290V60H490V290", "#fff", 14) +
  line(
    "M150 66V290M190 66V290M230 66V290M270 66V290M310 66V290M350 66V290M390 66V290M430 66V290M116 100H484M116 145H484M116 190H484M116 235H484",
    "#ffffff55",
    3,
  );
const ball = (x: number, y: number, r: number) =>
  dot(x, y, r, "#fff") +
  dot(x, y, r * 0.36, HUE.ink) +
  [0, 72, 144, 216, 288].map((turn) => put(x, y, 1, turn, dot(0, -r * 0.8, r * 0.2, HUE.ink))).join("");

export const picture: Picture = [
  frame(
    "#2f7f86",
    goal,
    player(1, 250, 235),
    player(2, 350, 235),
    bubble(270, 110, 130, 80, [200, 290]),
    arrow(310, 110, 230, 110, { color: HUE.pink, width: 14 }),
    player(0, 150, 325, { size: 1.2, look: [0.8, -0.6] }),
    ball(245, 350, 24),
    phone(500, 265, 1.05, 0, arrow(-16, 70, 22, -66, { color: HUE.gold })),
    hand(490, 330, -10),
  ),
  frame(
    "#2f7f86",
    goal,
    player(1, 185, 215, { turn: -60, mood: "scared" }),
    player(2, 270, 235, { turn: -35, mood: "scared" }),
    arrow(330, 330, 440, 150, { bend: -20, dash: "2 24" }),
    ball(450, 115, 24),
    player(0, 290, 338, { size: 1.1, mood: "happy", look: [0.7, -0.7] }),
    star(390, 345, 1.4),
  ),
];
