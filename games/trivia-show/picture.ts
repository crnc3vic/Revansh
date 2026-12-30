import {
  arrow,
  bubble,
  frame,
  HUE,
  hand,
  no,
  type Picture,
  phone,
  player,
  rect,
  star,
  text,
  yes,
} from "@gamerr/kit/picture";

export const picture: Picture = [
  frame(
    "#124238",
    rect(250, 40, 320, 100, HUE.ink, 10),
    text(410, 90, 250, 2, HUE.gold),
    ...[0, 1, 2, 3].map((i) =>
      rect(250 + (i % 2) * 166, 160 + Math.floor(i / 2) * 70, 154, 56, i === 1 ? HUE.gold : HUE.leaf, 8),
    ),
    phone(
      125,
      200,
      1.4,
      0,
      ...[0, 1, 2, 3].map((i) => rect(-46, -84 + i * 43, 92, 36, i === 1 ? HUE.gold : HUE.paper, 6)),
    ),
    hand(135, 165, -20),
    player(0, 330, 345, { size: 0.9, look: [0, -1] }),
    player(1, 440, 345, { size: 0.9, look: [0, -1] }),
  ),
  frame(
    "#124238",
    player(0, 120, 220, { size: 1.5, mood: "happy" }),
    star(75, 340, 1.1),
    star(140, 340, 1.1),
    arrow(205, 215, 345, 215, { color: HUE.gold, width: 18 }),
    player(1, 435, 220, { size: 1.5, mood: "scared", look: [-0.8, 0] }),
    bubble(455, 80, 160, 80, [440, 145]),
    text(445, 80, 90, 2),
    no(530, 50),
    yes(120, 110),
  ),
];
