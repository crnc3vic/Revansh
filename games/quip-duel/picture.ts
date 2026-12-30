import { arrow, frame, HUE, type Picture, phone, player, rect, star, text, typing } from "@gamerr/kit/picture";

export const picture: Picture = [
  frame(
    "#8a4b14",
    rect(180, 24, 240, 84, HUE.ink, 10),
    text(300, 66, 190, 2, HUE.gold),
    arrow(200, 116, 160, 150, { width: 9 }),
    arrow(400, 116, 440, 150, { width: 9 }),
    phone(140, 268, 0.95, -5, typing(text(0, 0, 70, 2, HUE.coral))),
    phone(460, 268, 0.95, 5, typing(text(0, 0, 70, 2, HUE.leaf))),
    player(0, 245, 310, { look: [-0.7, 0], mood: "happy" }),
    player(1, 355, 310, { look: [0.7, 0], mood: "happy" }),
  ),
  frame(
    "#8a4b14",
    rect(40, 40, 240, 130, HUE.paper, 12),
    text(160, 105, 180, 3, HUE.coral),
    rect(320, 40, 240, 130, HUE.paper, 12),
    text(440, 105, 180, 3, HUE.leaf),
    ...[
      [2, 90],
      [4, 165],
      [5, 240],
    ].map(([seat = 0, x = 0]) => player(seat, x, 225, { mood: "happy", look: [0, -1], size: 0.75 })),
    player(3, 440, 225, { look: [0, -1], size: 0.75 }),
    player(0, 100, 335, { mood: "happy", size: 1.1 }),
    star(180, 335, 1),
    star(235, 335, 1),
    star(290, 335, 1),
    player(1, 440, 335, { size: 1.1 }),
    star(520, 335, 1),
  ),
];
