import { arrow, crown, frame, HUE, line, type Picture, pad, player, rect } from "@gamerr/kit/picture";

const tiles = (x: number, y: number, n: number) =>
  Array.from({ length: n }, (_, i) => rect(x + i * 62, y, 58, 26, i % 2 ? "#cfe3d6" : "#f3d9a8", 4)).join("");
const water =
  rect(0, 330, 600, 70, HUE.water) +
  line("M0 330q25-18 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0", "#5cc4cf", 10);

export const picture: Picture = [
  frame(
    "#2c5f6b",
    water,
    tiles(30, 210, 9),
    player(0, 190, 160, { mood: "angry", size: 1.1 }),
    line("M60 130h50M40 160h70M60 190h50", HUE.paper, 8),
    arrow(255, 160, 385, 160, { color: HUE.gold, width: 18 }),
    player(1, 450, 160, { mood: "scared" }),
    pad(300, 322, { press: "a", push: [0.9, 0], size: 0.85 }),
  ),
  frame(
    "#2c5f6b",
    tiles(20, 210, 5),
    rect(340, 236, 50, 24, "#f3d9a8", 4),
    line("M284 212l12 12l-8 10M340 204l14 14", HUE.ink, 5),
    player(0, 150, 152, { mood: "happy", size: 1.2 }),
    crown(150, 94, 1.1),
    player(1, 465, 316, { mood: "out", turn: 24 }),
    water,
    line("M400 300l-20-40M465 250v-46M530 300l20-40", "#bfeef0", 12),
  ),
];
