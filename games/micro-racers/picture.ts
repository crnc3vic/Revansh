import { area, crown, frame, HUE, line, type Picture, pad, player, put, rect, star } from "@gamerr/kit/picture";

const car = (seat: number, x: number, y: number, turn: number, options = {}) =>
  put(
    x,
    y,
    1,
    turn,
    ...[
      [-40, -42],
      [40, -42],
      [-40, 42],
      [40, 42],
    ].map(([a = 0, b = 0]) => rect(a - 17, b - 10, 34, 20, HUE.ink, 6)),
    rect(-70, -38, 140, 76, HUE.paper, 24),
  ) + player(seat, x, y, { size: 0.75, ...options });

export const picture: Picture = [
  frame(
    "#e6d3b1",
    line("M-20 90H330Q520 90 520 250V420", "#6d6480", 130),
    line("M150 70Q330 60 420 110M150 118Q330 112 392 150", HUE.ink, 9),
    car(0, 462, 172, 78, { look: [0, 0.8] }),
    pad(190, 290, { press: "a", push: [0.9, 0] }),
  ),
  frame(
    "#e6d3b1",
    rect(0, 100, 600, 220, "#6d6480"),
    rect(470, 100, 72, 220, "#fff"),
    ...Array.from({ length: 12 }, (_, i) => rect(470 + (i % 2) * 36, 100 + i * 18.33, 36, 18.33, HUE.ink)),
    car(1, 90, 265, 0),
    area("M245 160l-110-26l40 26l-72 0l72 10l-40 22z", HUE.coral),
    area("M245 160l-72-12l22 14l-22 14z", HUE.gold),
    car(0, 340, 160, 0, { mood: "happy" }),
    crown(340, 112),
    star(300, 265, 1),
    star(370, 265, 1),
  ),
];
