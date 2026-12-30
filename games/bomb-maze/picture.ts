import { area, arrow, burst, dot, frame, HUE, line, type Picture, pad, player, rect, star } from "@gamerr/kit/picture";

const box = (x: number, y: number) => rect(x - 34, y - 34, 68, 68, "#e7c08a", 6) + dot(x, y, 16, HUE.coral);
const rocket = (x: number, y: number) =>
  rect(x - 17, y - 24, 34, 60, HUE.coral, 5) +
  rect(x - 17, y - 4, 34, 12, HUE.paper) +
  area(`M${x - 24} ${y - 22}L${x} ${y - 58}L${x + 24} ${y - 22}z`, HUE.gold);
const fire = (x: number, y: number) =>
  rect(x - 150, y - 26, 300, 52, HUE.coral, 26) +
  rect(x - 26, y - 130, 52, 260, HUE.coral, 26) +
  rect(x - 130, y - 13, 260, 26, HUE.gold, 13) +
  rect(x - 13, y - 110, 26, 220, HUE.gold, 13) +
  burst(x, y, 52);

export const picture: Picture = [
  frame(
    "#4a3a4e",
    box(60, 60),
    box(540, 60),
    box(540, 135),
    box(60, 135),
    pad(145, 310, { press: "a", push: [0.9, 0], size: 0.85 }),
    line("M160 130H440M300 40V220", HUE.gold, 7, "2 16"),
    rocket(300, 130),
    player(0, 455, 285, { look: [-0.9, -0.6], mood: "scared" }),
    arrow(330, 175, 402, 262, { bend: -22 }),
  ),
  frame(
    "#4a3a4e",
    box(60, 60),
    box(540, 60),
    fire(300, 200),
    player(1, 420, 200, { mood: "out", turn: 14 }),
    player(0, 100, 310, { mood: "happy", look: [0.8, -0.5] }),
    star(180, 310, 1.4),
  ),
];
