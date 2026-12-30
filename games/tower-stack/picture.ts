import { arrow, dot, frame, HUE, line, no, type Picture, pad, player, put, rect, star } from "@gamerr/kit/picture";

const bag = (seat: string, x: number, y: number, w: number, h: number) =>
  rect(x - w / 2, y - h, w, h - 4, seat, 8) +
  rect(x - w / 2, y - h / 2 - 5, w, 7, "#00000033") +
  rect(x - 8, y - h / 2 - 12, 16, 20, HUE.gold, 3);
const R = "#f2442e",
  B = "#2f6fed",
  G = "#1fa35c",
  Y = "#ffc42e";
const trolley = (x: number) =>
  rect(x - 110, 340, 220, 16, HUE.steel, 4) + dot(x - 70, 370, 17, HUE.ink) + dot(x + 70, 370, 17, HUE.ink);

export const picture: Picture = [
  frame(
    "#7a5a52",
    line("M430 0V56", HUE.steel, 9),
    line("M430 56q26 6 14 26q-14 16-28 2", HUE.steel, 9),
    bag(R, 430, 150, 110, 60),
    arrow(430, 162, 430, 212, { color: HUE.gold }),
    arrow(350, 110, 290, 110, { width: 9 }),
    arrow(510, 110, 570, 110, { width: 9 }),
    trolley(430),
    bag(B, 430, 340, 160, 56),
    bag(G, 415, 284, 120, 54),
    pad(145, 290, { press: "b", push: [0.9, 0], two: true, size: 0.95 }),
    player(0, 145, 130, { size: 1.3, look: [0.9, 0] }),
  ),
  frame(
    "#7a5a52",
    trolley(250),
    bag(B, 250, 340, 160, 60),
    bag(G, 262, 280, 120, 60),
    bag(Y, 245, 220, 130, 60),
    bag(R, 258, 160, 100, 60),
    star(355, 130, 1),
    star(410, 130, 1),
    star(465, 130, 1),
    star(365, 250, 1),
    star(420, 250, 1),
    player(0, 258, 62, { mood: "happy", size: 0.8 }),
    arrow(110, 330, 110, 90, { color: HUE.gold, width: 16 }),
    put(500, 340, 1, 38, bag(B, 0, 26, 96, 52)),
    no(565, 295),
  ),
];
