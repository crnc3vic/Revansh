import { area, arrow, dot, frame, HUE, heart, line, type Picture, pad, player, rect } from "@gamerr/kit/picture";

const sea = rect(0, 330, 600, 70, HUE.water);
const block = (x: number, y: number) =>
  rect(x - 27, y - 20, 54, 40, "#e7c08a", 5) + rect(x - 27, y + 10, 54, 10, HUE.wood, 5);
const roof = (x: number, y: number) => area(`M${x - 82} ${y}L${x} ${y - 70}L${x + 82} ${y}z`, HUE.coral);

export const picture: Picture = [
  frame(
    "#e0a45c",
    pad(140, 312, { press: "a", push: [0.9, 0], size: 0.85 }),
    player(0, 130, 160),
    block(130, 88),
    arrow(205, 140, 335, 140),
    ...[0, 1, 2].flatMap((row) => [0, 1].map((i) => (row === 0 && i === 1 ? "" : block(430 + i * 58, 330 - row * 44)))),
    block(488, 330),
    line("M403 218V200H515V262", HUE.paper, 6, "2 14"),
    line("M378 200L459 130L540 200z", HUE.paper, 6, "2 14"),
  ),
  frame(
    "#5bb8c9",
    rect(0, 290, 330, 110, "#e0a45c"),
    sea,
    rect(0, 300, 320, 100, "#e0a45c"),
    rect(95, 170, 130, 130, "#e7c08a"),
    roof(160, 172),
    rect(140, 230, 40, 70, HUE.bark),
    rect(108, 190, 30, 30, HUE.gold),
    rect(182, 190, 30, 30, HUE.gold),
    player(0, 60, 320, { mood: "happy", size: 0.9 }),
    player(2, 260, 320, { mood: "happy", size: 0.9 }),
    heart(160, 70, 1.2),
    area("M360 300H590L560 362H392z", HUE.paper),
    rect(420, 240, 120, 60, "#fff", 6),
    rect(450, 196, 34, 46, HUE.coral),
    ...[0, 1, 2].map((i) => dot(445 + i * 36, 268, 12, HUE.plum)),
    arrow(400, 210, 310, 210, { color: HUE.ink }),
  ),
];
