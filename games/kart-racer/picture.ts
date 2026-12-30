import { area, dot, frame, HUE, line, type Picture, pad, player, rect, star } from "@gamerr/kit/picture";

const kart = (seat: number, x: number, y: number, scarf: number, mood: "calm" | "happy" = "calm") =>
  (scarf ? line(`M${x - 24} ${y - 8}q${-scarf / 4}-26 ${-scarf / 2} 0t${-scarf / 2} 0`, HUE.gold, 18) : "") +
  player(seat, x, y - 20, { size: 0.95, mood }) +
  rect(x - 62, y + 12, 124, 30, HUE.ink, 14) +
  dot(x - 38, y + 44, 19, HUE.steel) +
  dot(x + 38, y + 44, 19, HUE.steel);
const road = rect(0, 236, 600, 164, "#5d5470") + line("M20 330H600", HUE.paper, 8, "50 40");

export const picture: Picture = [
  frame(
    "#e58a4e",
    road,
    kart(1, 480, 214, 0),
    kart(0, 290, 214, 200),
    line("M424 150H350M424 186H362M424 222H372", HUE.paper, 7, "24 16"),
    pad(140, 336, { push: [0.9, 0], two: true, size: 0.7 }),
  ),
  frame(
    "#e58a4e",
    road,
    rect(430, 60, 16, 200, HUE.paper),
    rect(560, 60, 16, 200, HUE.paper),
    rect(420, 40, 166, 48, HUE.coral, 8),
    star(503, 64, 0.8),
    kart(1, 130, 214, 0),
    kart(0, 370, 214, 0, "happy"),
    area("M300 236l-70-24l24 24l-44 8l44 10l-20 22z", HUE.gold),
    pad(130, 336, { press: "a", two: true, size: 0.7 }),
  ),
];
