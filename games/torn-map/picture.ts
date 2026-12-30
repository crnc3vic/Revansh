import { seatLook, shapePath } from "@gamerr/kit";
import {
  area,
  arrow,
  bubble,
  dot,
  frame,
  HUE,
  line,
  type Picture,
  phone,
  player,
  put,
  rect,
  sign,
} from "@gamerr/kit/picture";

const PAPER = "#f3e3c3";
const INK = "#3a2a20";

const key = (seat: number, x: number, y: number, size = 1) =>
  put(
    x,
    y,
    size,
    0,
    line("M0 14V60M0 58H18M0 42H14", HUE.gold, 9),
    `<path d="${shapePath(seatLook(seat).shape)}" fill="${seatLook(seat).color}" stroke="${INK}" stroke-width="1.600" transform="scale(2.1) translate(-12 -14)"/>`,
  );

const door = (x: number, y: number, open: boolean) =>
  rect(x - 52, y - 118, 104, 118, "#5a4a42", 6) +
  rect(x - 38, y - 102, 76, 102, open ? HUE.gold : "#7a4524", 3) +
  (open
    ? area(`M${x - 38} ${y - 102}L${x - 74} ${y - 88}V${y + 12}L${x - 38} ${y}Z`, "#7a4524") +
      area(`M${x + 38} ${y - 102}L${x + 74} ${y - 88}V${y + 12}L${x + 38} ${y}Z`, "#7a4524")
    : line(`M${x} ${y - 100}V${y}`, INK, 4) + dot(x + 12, y - 50, 6, HUE.gold));

const paper = area("M24 40L190 30L380 42L576 28L584 190L572 372L400 364L210 376L22 366L32 210Z", PAPER);

export const picture: Picture = [
  // One person sees the walls, the other one walks.
  frame(
    HUE.water,
    area("M250 40L420 30L576 40L584 190L572 366L420 360L262 370L238 280L262 200L236 120Z", PAPER),
    player(1, 400, 250, { size: 1.25, look: [0.9, -0.2] }),
    sign(505, 262, "?", 90, INK),
    phone(
      118,
      250,
      1.15,
      -8,
      rect(-50, -90, 100, 100, PAPER, 4),
      line("M-38-78H34V-46H-4M-38-46V-2H2V-20M34-22V-2", INK, 6),
      key(1, 18, -62, 0.42),
      dot(0, 52, 26, HUE.plum),
      dot(0, 52, 14, HUE.haze),
    ),
    player(0, 118, 70, { size: 0.9, look: [0.9, 0.3] }),
    bubble(262, 78, 130, 76, [168, 74]),
    arrow(222, 78, 302, 78, { color: HUE.coral, width: 14 }),
  ),
  // Everybody brings a key, and the door opens for all.
  frame(
    HUE.water,
    paper,
    door(300, 190, true),
    arrow(300, 262, 300, 150, { color: HUE.coral, width: 15 }),
    ...[0, 1, 2].map((seat, i) => player(seat, 130 + i * 170, 318, { size: 1, mood: "happy", look: [0, -0.9] })),
    ...[0, 1, 2].map((seat, i) => key(seat, 68 + i * 170, 268, 0.8)),
  ),
];
