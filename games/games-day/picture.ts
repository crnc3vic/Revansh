import { arrow, crown, dot, frame, HUE, line, oval, type Picture, player, put, rect, star } from "@gamerr/kit/picture";

const tile = (x: number, y: number, fill: string, ...on: string[]) =>
  put(x, y, 1, 0, rect(-135, -85, 270, 170, fill, 12), ...on);

export const picture: Picture = [
  frame(
    HUE.plum,
    tile(152, 104, "#c8553d", player(0, -50, 14), arrow(10, 14, 100, 14), line("M-120 66H120", HUE.paper, 6)),
    tile(
      448,
      104,
      "#2f8f63",
      player(0, -66, 30),
      line("M-60-24L30-48", HUE.bark, 12),
      rect(20, -78, 44, 56, HUE.steel, 8),
      arrow(74, -44, 120, 30, { bend: -20, width: 9 }),
    ),
    tile(
      152,
      296,
      "#2f6fa8",
      dot(50, 0, 56, HUE.paper),
      dot(50, 0, 36, HUE.coral),
      dot(50, 0, 16, HUE.paper),
      oval(-70, 34, 36, 18, HUE.steel),
      arrow(-70, 4, 22, -8, { bend: 18, width: 9, color: HUE.ink }),
    ),
    tile(
      448,
      296,
      "#a77a1e",
      ...[0, 1, 2, 3].map((i) => rect(-34 + (i % 2) * 8, 46 - i * 26, 68, 23, i % 2 ? HUE.ink : HUE.coral, 5)),
      player(0, 4, -58, { size: 0.55 }),
    ),
    dot(300, 200, 50, HUE.paper),
    dot(300, 200, 38, HUE.ink),
    line("M300 200V174M300 200L318 208", HUE.gold, 7),
    rect(290, 138, 20, 16, HUE.paper, 4),
  ),
  frame(
    "#b5452f",
    ...[0, 1, 2, 3].map((i) => rect(0, 78 + i * 82, 600, 6, HUE.paper)),
    player(1, 90, 122, { size: 0.75 }),
    player(2, 170, 208, { size: 0.75 }),
    player(3, 60, 288, { size: 0.75 }),
    player(0, 385, 208, { size: 1.2, mood: "happy" }),
    star(225, 208, 0.7),
    star(265, 208, 0.7),
    star(305, 208, 0.7),
    crown(385, 148),
    rect(490, 0, 80, 400, "#fff"),
    ...Array.from({ length: 20 }, (_, i) => rect(490 + (i % 2) * 40, i * 20, 40, 20, HUE.ink)),
  ),
];
