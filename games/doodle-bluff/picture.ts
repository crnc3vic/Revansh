import {
  area,
  DOODLES,
  frame,
  HUE,
  line,
  no,
  type Picture,
  phone,
  player,
  put,
  rect,
  star,
  THINGS,
  typing,
  yes,
} from "@gamerr/kit/picture";

const wall = area("M0 0H600V300Q500 280 420 305T240 300T0 310z", "#c98f5c");

export const picture: Picture = [
  frame(
    "#5e3a2a",
    wall,
    put(170, 140, 2.3, 0, line(DOODLES.fish, HUE.ink, 4)),
    player(0, 215, 290, { size: 1.3, look: [-0.5, -0.9] }),
    line("M190 235L225 175", HUE.paper, 14),
    phone(455, 190, 1.35, 6, typing(put(0, 0, 0.8, 0, THINGS.house(HUE.pink)))),
    player(1, 330, 320, { size: 1.05, look: [0.8, -0.8] }),
  ),
  frame(
    "#5e3a2a",
    wall,
    put(300, 80, 1.7, 0, line(DOODLES.fish, HUE.ink, 5)),
    rect(35, 160, 160, 90, HUE.pink, 10),
    put(115, 205, 0.9, 0, THINGS.house("#fff")),
    rect(220, 160, 160, 90, HUE.mint, 10),
    put(300, 205, 1, 0, THINGS.fish()),
    rect(405, 160, 160, 90, HUE.paper, 10),
    put(485, 205, 0.9, 0, THINGS.sun()),
    yes(378, 160),
    player(2, 300, 320, { mood: "happy" }),
    star(370, 325, 1.1),
    player(3, 115, 320, { mood: "scared", look: [0, -1] }),
    no(180, 330, 0.8),
  ),
];
