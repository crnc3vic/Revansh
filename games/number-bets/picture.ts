import {
  area,
  arrow,
  frame,
  HUE,
  line,
  no,
  oval,
  type Picture,
  player,
  rect,
  sign,
  star,
  yes,
} from "@gamerr/kit/picture";

const card = (x: number, y: number, value: string, fill: string) =>
  rect(x - 62, y - 42, 124, 84, fill, 10) + sign(x, y, value, 56, HUE.ink);
const chip = (x: number, y: number) =>
  oval(x, y, 32, 13, "#c42f5c") + oval(x, y - 7, 32, 13, HUE.pink) + oval(x, y - 7, 16, 6, HUE.paper);

export const picture: Picture = [
  frame(
    "#1b5c78",
    ...[
      ["40", 1],
      ["70", 0],
      ["90", 3],
    ].map(
      ([value, seat], i) =>
        player(Number(seat), 200, 75 + i * 125, { size: 0.9 }) + card(320, 75 + i * 125, String(value), HUE.paper),
    ),
    chip(430, 215),
    chip(430, 200),
    chip(430, 185),
    chip(430, 345),
    player(2, 535, 200, { size: 1.1, look: [-0.9, 0] }),
    sign(80, 200, "?", 150, HUE.gold),
  ),
  frame(
    "#1b5c78",
    rect(280, 20, 16, 360, HUE.ink, 8),
    card(170, 80, "40", HUE.haze),
    card(170, 190, "70", HUE.mint),
    card(170, 335, "90", HUE.haze),
    line("M300 250H590", HUE.gold, 10, "2 18"),
    oval(410, 250, 78, 34, HUE.gold),
    rect(388, 200, 40, 28, HUE.gold, 6),
    sign(405, 250, "80", 48, HUE.ink),
    area("M480 250l34-24v48z", HUE.gold),
    yes(108, 150),
    no(108, 295),
    player(0, 370, 125, { mood: "happy", size: 1.1 }),
    star(460, 125, 1.2),
    star(530, 125, 1.2),
    chip(350, 352),
    chip(350, 337),
    player(2, 430, 345, { mood: "happy" }),
    star(515, 345, 1.2),
    arrow(288, 60, 288, 235, { width: 9, color: HUE.paper }),
  ),
];
