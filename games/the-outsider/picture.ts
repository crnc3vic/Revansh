import {
  area,
  arrow,
  frame,
  HUE,
  line,
  type Picture,
  phone,
  player,
  put,
  rect,
  sign,
  THINGS,
} from "@gamerr/kit/picture";

export const picture: Picture = [
  frame(
    "#5a2a22",
    ...[
      [1, 85],
      [2, 225],
      [4, 375],
      [0, 515],
    ].map(
      ([seat = 0, x = 0]) =>
        phone(
          x,
          125,
          0.88,
          0,
          rect(-47, -84, 94, 168, seat ? HUE.gold : HUE.haze, 6),
          seat ? put(0, 0, 1, 0, THINGS.fish()) : sign(0, 0, "?", 100, "#fff"),
        ) + player(seat, x, 310, { size: 1.05, ...(seat ? {} : { mood: "scared", look: [-0.9, 0] }) }),
    ),
  ),
  frame(
    "#5a2a22",
    rect(150, 20, 300, 180, HUE.paper, 8),
    line("M190 115Q260 40 350 110", "#2f6fed", 11),
    line("M190 115Q260 190 350 110", "#e0a000", 11),
    line("M350 110L405 70V150z", "#e85aa8", 11),
    line("M265 40q16 14 0 28", "#f2442e", 11),
    player(0, 300, 310, { size: 1.25, mood: "scared", look: [0, -0.5] }),
    area("M262 262l6-34l22 22zM338 262l-6-34l-22 22z", HUE.steel),
    player(1, 90, 290, { mood: "angry" }),
    player(2, 490, 260, { mood: "angry", look: [-0.7, 0], size: 0.9 }),
    player(4, 540, 345, { mood: "angry", look: [-0.7, 0], size: 0.9 }),
    arrow(150, 295, 222, 305, { color: HUE.gold }),
    arrow(445, 268, 378, 295, { color: HUE.gold }),
    arrow(485, 345, 385, 328, { color: HUE.gold }),
  ),
];
