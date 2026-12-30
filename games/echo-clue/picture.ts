import {
  arrow,
  bubble,
  frame,
  HUE,
  no,
  type Picture,
  phone,
  player,
  put,
  rect,
  sign,
  THINGS,
  text,
  yes,
} from "@gamerr/kit/picture";

export const picture: Picture = [
  frame(
    "#2a2148",
    ...[
      [1, 105],
      [2, 300],
      [3, 495],
    ].map(
      ([seat = 0, x = 0]) =>
        phone(
          x,
          118,
          0.88,
          0,
          rect(-47, -84, 94, 90, HUE.gold, 6),
          put(0, -40, 1, 0, THINGS.sun(HUE.coral)),
          text(0, 50, 70, 2),
        ) + player(seat, x + 62, 205, { size: 0.85, look: [-0.6, -0.4] }),
    ),
    player(0, 300, 325, { size: 1.3 }),
    rect(236, 303, 128, 30, HUE.ink, 8),
    sign(400, 318, "?", 70, HUE.gold),
  ),
  frame(
    "#2a2148",
    player(1, 80, 85),
    bubble(200, 70, 120, 74, [128, 95]),
    text(200, 70, 80, 1, HUE.pink),
    player(2, 80, 200),
    bubble(200, 185, 120, 74, [128, 210]),
    text(200, 185, 80, 1, HUE.pink),
    no(275, 128, 1.3),
    player(3, 80, 320),
    bubble(200, 305, 120, 74, [128, 330]),
    text(200, 305, 80, 1, HUE.leaf),
    arrow(285, 305, 385, 270, { color: HUE.mint }),
    player(0, 465, 250, { size: 1.5, mood: "happy", look: [-0.5, 0] }),
    bubble(480, 95, 130, 110, [470, 180]),
    put(480, 95, 1, 0, THINGS.sun(HUE.coral)),
    yes(552, 50),
  ),
];
