import { arrow, burst, frame, HUE, line, type Picture, pad, player, put, rect, star } from "@gamerr/kit/picture";

const tank = (seat: number, x: number, y: number, aim: number, options = {}) =>
  rect(x - 60, y - 50, 120, 22, HUE.ink, 8) +
  rect(x - 60, y + 28, 120, 22, HUE.ink, 8) +
  rect(x - 54, y - 34, 108, 68, HUE.steel, 8) +
  put(x, y, 1, aim, rect(0, -10, 86, 20, HUE.ink, 6)) +
  player(seat, x, y, { size: 0.68, ...options });
const crate = (x: number, y: number, w: number, h: number, fill: string) =>
  rect(x, y, w, h, fill, 4) +
  line(
    `M${x + 18} ${y + 12}V${y + h - 12}M${x + w / 2} ${y + 12}V${y + h - 12}M${x + w - 18} ${y + 12}V${y + h - 12}`,
    "#00000033",
    7,
  );

export const picture: Picture = [
  frame(
    "#5d6470",
    tank(0, 170, 130, -28),
    line("M236 40A115 115 0 0 1 284 150", HUE.gold, 9, "2 18"),
    arrow(270, 78, 380, 20, { color: HUE.gold }),
    crate(430, 90, 110, 200, "#2f8f8a"),
    pad(200, 305, { press: "a", push: [0.6, -0.6] }),
  ),
  frame(
    "#5d6470",
    crate(180, 0, 260, 60, HUE.coral),
    crate(260, 170, 80, 180, "#2f8f8a"),
    tank(0, 100, 250, -52, { mood: "happy" }),
    line("M160 175L300 66", HUE.gold, 10, "2 20"),
    arrow(300, 66, 440, 200, { color: HUE.gold, width: 10, dash: "2 20" }),
    burst(478, 245, 84),
    tank(1, 490, 260, 180, { mood: "out" }),
    star(70, 110, 1.3),
    star(135, 90, 1.3),
  ),
];
