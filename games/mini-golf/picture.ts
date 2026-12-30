import {
  area,
  arrow,
  burst,
  frame,
  HUE,
  hand,
  oval,
  type Picture,
  phone,
  player,
  rect,
  star,
} from "@gamerr/kit/picture";

const hole = (x: number, y: number) =>
  oval(x, y, 44, 20, HUE.ink) +
  rect(x - 4, y - 150, 8, 152, HUE.paper, 4) +
  area(`M${x + 4} ${y - 148}l70 24l-70 24z`, HUE.coral);

export const picture: Picture = [
  frame(
    "#4f9a6a",
    phone(130, 200, 1.35, 0, arrow(0, 72, 0, -72, { color: HUE.gold })),
    hand(130, 290, -15),
    player(0, 295, 300),
    arrow(350, 278, 470, 222, { dash: "2 24" }),
    hole(520, 210),
  ),
  frame(
    "#4f9a6a",
    hole(150, 210),
    player(0, 150, 178, { size: 0.9, mood: "happy" }),
    area("M100 210a50 20 0 0 0 100 0v40h-100z", "#4f9a6a"),
    area("M106 210a44 20 0 0 0 88 0l6 0v22h-100v-22z", "#4f9a6a"),
    star(60, 110, 1.2),
    star(60, 190, 1.2),
    player(3, 340, 290, { mood: "angry" }),
    arrow(230, 330, 288, 308, { width: 9 }),
    burst(395, 268, 26),
    player(1, 450, 245, { mood: "scared", turn: 16 }),
    arrow(505, 215, 570, 160, { width: 9 }),
  ),
];
