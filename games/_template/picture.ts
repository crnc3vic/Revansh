import { arrow, crown, dot, frame, HUE, type Picture, pad, player } from "@gamerr/kit/picture";

const coin = (x: number, y: number) => dot(x, y, 24, HUE.gold) + dot(x, y, 14, "#e09b1f");

export const picture: Picture = [
  frame(
    HUE.leaf,
    pad(150, 300, { press: "a", push: [0.9, 0] }),
    player(0, 170, 125, { size: 1.4 }),
    arrow(260, 125, 440, 125),
    coin(500, 125),
  ),
  frame(
    HUE.leaf,
    player(0, 200, 250, { size: 1.5, mood: "happy" }),
    crown(200, 176, 1.2),
    ...[0, 1, 2, 3].map((i) => coin(125 + i * 50, 350)),
    player(1, 450, 280),
    coin(450, 350),
  ),
];
