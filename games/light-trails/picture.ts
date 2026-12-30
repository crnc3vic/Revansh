import { area, arrow, burst, frame, HUE, line, type Picture, pad, player, put, star } from "@gamerr/kit/picture";

const boat = (seat: number, x: number, y: number, options = {}) =>
  player(seat, x, y - 26, { size: 0.85, ...options }) +
  area(`M${x - 62} ${y}H${x + 62}L${x + 40} ${y + 34}H${x - 40}z`, HUE.bark);
const glow = (d: string, color: string) => line(d, `${color}66`, 30) + line(d, color, 12);

export const picture: Picture = [
  frame(
    "#123f4d",
    glow("M20 60C140 40 160 170 270 160S360 90 470 110", "#f2442e"),
    boat(0, 480, 130),
    arrow(510, 60, 575, 40, { bend: 8, width: 9 }),
    arrow(510, 190, 560, 225, { bend: -8, width: 9 }),
    pad(180, 310, { push: [0.9, 0], size: 0.9 }),
  ),
  frame(
    "#123f4d",
    glow("M20 120C160 60 260 330 400 330S500 150 380 90", "#f2442e"),
    boat(0, 350, 110, { mood: "happy", look: [0.6, 0.8] }),
    burst(445, 250, 62, HUE.paper),
    put(500, 262, 1, 34, boat(1, 0, 0, { mood: "out" })),
    star(230, 90, 1.5),
  ),
];
