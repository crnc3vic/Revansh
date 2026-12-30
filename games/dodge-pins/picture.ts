import {
  area,
  arrow,
  burst,
  dot,
  frame,
  HUE,
  hand,
  line,
  type Picture,
  phone,
  player,
  put,
  rect,
  star,
} from "@gamerr/kit/picture";

const pier =
  rect(0, 0, 600, 400, "#2f5d62") +
  area("M0 400V210H600V400z", "#a5805e") +
  line("M0 250H600M0 300H600M0 355H600", "#6d4d3d", 5);
const ball = (x: number, y: number, r: number) =>
  dot(x, y, r, "#f2442e") +
  dot(x - r * 0.25, y - r * 0.3, r * 0.13, HUE.ink) +
  dot(x + r * 0.2, y - r * 0.35, r * 0.13, HUE.ink) +
  dot(x, y - r * 0.02, r * 0.13, HUE.ink);
const spot = (x: number, y: number) =>
  `<ellipse cx="${x}" cy="${y}" rx="44" ry="13" fill="none" stroke="${HUE.paper}" stroke-width="5" opacity=".7"/>`;
const key = (y: number, on: boolean, mark: string) =>
  rect(-44, y - 24, 88, 48, on ? HUE.gold : HUE.plum, 10) + line(mark, on ? HUE.ink : HUE.haze, 8);

export const picture: Picture = [
  frame(
    "#2f5d62",
    pier,
    spot(80, 235),
    spot(190, 235),
    spot(300, 235),
    player(1, 190, 185, { mood: "scared", look: [-0.2, 1] }),
    player(2, 300, 185, { mood: "scared", look: [-0.6, 1] }),
    arrow(172, 120, 88, 120, { bend: 14, color: HUE.gold }),
    ball(205, 325, 52),
    phone(
      490,
      205,
      1.25,
      0,
      key(-58, true, "M18 -58H-18M-6 -70L-18 -58L-6 -46"),
      key(0, false, "M-10 0H10"),
      key(58, false, "M-18 58H18M6 46L18 58L6 70"),
    ),
    hand(484, 145, -14),
  ),
  frame(
    "#2f5d62",
    pier,
    spot(130, 235),
    burst(130, 165, 82),
    player(1, 92, 185, { mood: "out", turn: -38 }),
    player(3, 172, 185, { mood: "out", turn: 38 }),
    put(410, 0, 1, 0, spot(0, 235)),
    player(2, 410, 180, { mood: "happy" }),
    star(410, 90, 1.3),
    ball(295, 320, 50),
    arrow(300, 250, 268, 130, { dash: "2 22", bend: -8 }),
  ),
];
