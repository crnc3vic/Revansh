import { arrow, dot, frame, HUE, heart, line, type Picture, pad, player, rect } from "@gamerr/kit/picture";

const cliff = (x: number, w: number) => rect(x, 220, w, 180, "#7d6a8c") + rect(x, 220, w, 22, "#e8e4ff", 8);
const horns = (x: number, y: number) =>
  line(`M${x - 16} ${y - 40}q-4-20-20-20M${x + 16} ${y - 40}q4-20 20-20`, HUE.sand, 9);
const goat = (seat: number, x: number, y: number, options = {}) => horns(x, y) + player(seat, x, y, options);

export const picture: Picture = [
  frame(
    "#4a86a8",
    cliff(-20, 210),
    cliff(440, 200),
    line("M130 172Q200 160 245 110Q300 130 345 90Q410 130 480 172", HUE.sand, 9),
    goat(1, 110, 172),
    goat(0, 240, 105, { mood: "happy" }),
    goat(2, 355, 92, { mood: "happy" }),
    goat(3, 490, 165, { look: [-0.8, -0.3] }),
    arrow(180, 60, 420, 60, { bend: 22, width: 10, color: HUE.gold }),
    pad(315, 312, { press: "a", push: [0.9, 0], two: true, size: 0.85 }),
  ),
  frame(
    "#4a86a8",
    line("M-10 90L610 20", HUE.ink, 8),
    line("M300 56V110", HUE.steel, 12),
    rect(120, 110, 360, 230, HUE.coral, 30),
    rect(145, 140, 310, 110, "#bfe6f0", 14),
    goat(1, 190, 210, { size: 0.85, mood: "happy" }),
    goat(0, 265, 210, { size: 0.85, mood: "happy" }),
    goat(2, 340, 210, { size: 0.85, mood: "happy" }),
    goat(3, 412, 210, { size: 0.85, mood: "happy" }),
    rect(145, 250, 310, 60, HUE.coral),
    heart(300, 292, 1.1),
    arrow(500, 230, 575, 220, { color: HUE.gold }),
    dot(62, 280, 44, HUE.paper),
    line("M62 280V250M62 280L82 290", HUE.ink, 8),
  ),
];
