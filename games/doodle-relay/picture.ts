import {
  arrow,
  DOODLES,
  frame,
  HUE,
  hand,
  heart,
  line,
  type Picture,
  phone,
  player,
  put,
  rect,
  THINGS,
  text,
} from "@gamerr/kit/picture";

const letter = (x: number, y: number, size: number, ...on: string[]) =>
  put(x, y, size, 0, rect(-62, -50, 124, 100, HUE.paper, 8), ...on);

export const picture: Picture = [
  frame(
    "#2f5a8a",
    phone(
      110,
      170,
      1.15,
      0,
      rect(-47, -84, 94, 60, HUE.gold, 6),
      put(0, -54, 0.62, 0, THINGS.house()),
      rect(-47, -14, 94, 100, HUE.paper, 6),
      put(0, 34, 1, 0, line(DOODLES.house, HUE.ink, 5)),
    ),
    hand(128, 226, -20),
    player(0, 250, 330, { size: 0.9 }),
    arrow(205, 170, 300, 170),
    letter(385, 100, 1, put(0, 0, 1, 0, line(DOODLES.house, HUE.ink, 5))),
    arrow(385, 160, 385, 215, { width: 9 }),
    rect(323, 230, 124, 56, HUE.ink, 8),
    text(385, 258, 80, 1, HUE.gold),
    line("M437 246v24", HUE.paper, 5),
    player(1, 520, 250, { size: 1.2, look: [-0.8, 0] }),
    arrow(450, 340, 560, 340, { width: 9, dash: "2 18" }),
  ),
  frame(
    "#2f5a8a",
    letter(100, 110, 1, THINGS.house()),
    arrow(172, 110, 222, 110, { width: 9 }),
    letter(300, 110, 1, line("M-26 34V2L-40 4L2-30L36 4L26 4L30 34zM-8 34V20H8V34M14-26q14-14 26-2", HUE.ink, 5)),
    arrow(372, 110, 422, 110, { width: 9 }),
    letter(500, 110, 1, THINGS.fish()),
    heart(262, 210, 1),
    heart(306, 224, 1.2),
    heart(350, 208, 1),
    player(1, 300, 312, { mood: "happy", size: 1.3 }),
    player(0, 100, 290, { mood: "happy", look: [0.8, -0.6] }),
    player(3, 500, 290, { mood: "scared", look: [0, -1] }),
  ),
];
