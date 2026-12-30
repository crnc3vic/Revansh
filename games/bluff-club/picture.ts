import {
  arrow,
  frame,
  HUE,
  line,
  type Picture,
  phone,
  player,
  put,
  rect,
  star,
  THINGS,
  text,
  typing,
  yes,
} from "@gamerr/kit/picture";

const card = (x: number, y: number, fill: string, ...on: string[]) =>
  put(x, y, 1, 0, rect(-80, -44, 160, 88, fill, 10), ...on);

export const picture: Picture = [
  frame(
    "#5a1730",
    rect(40, 50, 330, 116, HUE.paper, 12),
    text(150, 86, 160),
    text(290, 86, 110),
    text(105, 130, 80),
    rect(160, 108, 130, 42, HUE.pink, 8),
    player(0, 120, 290, { size: 1.3, look: [0.8, -0.3] }),
    phone(455, 232, 1.25, 8, typing(put(0, 0, 0.8, 0, THINGS.fish(HUE.pink)))),
    arrow(368, 250, 246, 168, { bend: -30, color: HUE.pink }),
  ),
  frame(
    "#5a1730",
    card(105, 90, HUE.mint, text(0, 0, 110, 2, HUE.ink)),
    card(300, 90, HUE.pink, put(0, 0, 0.9, 0, THINGS.fish("#fff"))),
    card(495, 90, HUE.paper, text(0, 0, 110, 2)),
    yes(170, 52),
    player(0, 105, 200, { mood: "happy" }),
    star(105, 290, 1.4),
    player(1, 262, 195, { size: 0.85, look: [0, -1] }),
    player(2, 342, 195, { size: 0.85, look: [0, -1] }),
    line("M300 250V272", HUE.paper, 8),
    player(3, 300, 338, { mood: "happy" }),
    star(376, 338, 1.2),
    star(440, 338, 1.2),
  ),
];
