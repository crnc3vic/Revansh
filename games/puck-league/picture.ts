import { arrow, burst, frame, HUE, line, oval, type Picture, pad, player, rect, star } from "@gamerr/kit/picture";

const rink =
  rect(30, 30, 540, 340, "#e58a4e", 60) +
  rect(30, 30, 270, 340, "#2f6b86", 60) +
  rect(200, 30, 100, 340, "#2f6b86") +
  line("M300 34V366", HUE.paper, 6) +
  rect(30, 30, 0, 0, HUE.paper);
const gate = (x: number, half: number) =>
  rect(x - 14, 200 - half, 28, half * 2, HUE.ink) +
  rect(x - 14, 200 - half - 24, 28, 24, HUE.gold, 5) +
  rect(x - 14, 200 + half, 28, 24, HUE.gold, 5);
const puck = (x: number, y: number) => oval(x, y + 7, 27, 17, "#8a8296") + oval(x, y, 27, 17, "#fff");

export const picture: Picture = [
  frame(
    "#2b1711",
    rink,
    gate(40, 50),
    gate(560, 50),
    player(0, 180, 130, { size: 1.1 }),
    player(2, 130, 265, { size: 0.9 }),
    puck(258, 145),
    arrow(296, 152, 500, 190, { color: HUE.gold, width: 14 }),
    player(1, 440, 95, { size: 0.9, look: [-0.8, 0.5] }),
    pad(370, 312, { press: "a", push: [0.9, 0.2], size: 0.75 }),
  ),
  frame(
    "#2b1711",
    rink,
    gate(40, 95),
    gate(560, 50),
    line("M330 200H480", HUE.paper, 9, "2 22"),
    burst(545, 200, 46),
    puck(545, 200),
    player(0, 200, 150, { mood: "happy", size: 1.1 }),
    player(2, 200, 270, { mood: "happy", size: 1.1 }),
    star(400, 120, 1.5),
    arrow(92, 160, 92, 90, { width: 10, color: HUE.pink }),
    arrow(92, 240, 92, 310, { width: 10, color: HUE.pink }),
  ),
];
