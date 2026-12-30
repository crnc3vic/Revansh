import {
  arrow,
  burst,
  frame,
  HUE,
  line,
  no,
  type Picture,
  phone,
  player,
  put,
  rect,
  sign,
  star,
  THINGS,
  text,
  typing,
  yes,
} from "@gamerr/kit/picture";

const NIGHT = "#20304a";
const PAPER = "#f0e2c8";

/** A paper card on two strings. */
const card = (x: number, y: number, w: number, h: number, fill: string, ...on: string[]) =>
  line(`M${x - w * 0.3} 0V${y - h / 2}M${x + w * 0.3} 0V${y - h / 2}`, "#6d7a92", 3) +
  rect(x - w / 2, y - h / 2, w, h, fill, 8) +
  put(x, y, 1, 0, ...on);

const question = (x: number, y: number, fill: string) =>
  card(x, y, 150, 84, fill, sign(-46, 0, "?", 52, HUE.ink), text(26, 0, 74, 2, HUE.haze));

export const picture: Picture = [
  // Only the phone knows the question. The answer goes to the TV alone.
  frame(
    NIGHT,
    phone(150, 232, 1.35, -6, typing(put(-22, 0, 1, 0, sign(0, 0, "?", 50, HUE.pink)), text(20, 0, 40, 2))),
    player(0, 300, 330, { size: 1.15, look: [0.7, -0.6] }),
    arrow(262, 190, 352, 130, { bend: 16, color: HUE.gold }),
    card(460, 116, 210, 124, PAPER, put(0, 0, 1.05, 0, THINGS.fish())),
    player(1, 420, 262, { look: [0.2, -1] }),
    player(2, 520, 262, { look: [-0.2, -1] }),
    sign(470, 340, "?", 70, PAPER),
  ),
  // Some find the question and some do not: both sides earn.
  frame(
    NIGHT,
    question(105, 92, "#9aa0ac"),
    question(300, 92, HUE.gold),
    question(495, 92, "#9aa0ac"),
    yes(368, 46),
    no(563, 46),
    player(1, 300, 196, { size: 0.95, mood: "happy" }),
    star(368, 196, 0.9),
    player(2, 495, 196, { size: 0.95, mood: "scared" }),
    burst(150, 300, 88, "#d1495b"),
    player(0, 150, 300, { size: 1.35, mood: "happy", look: [0.8, -0.3] }),
    star(268, 312, 1.1),
    arrow(440, 232, 318, 304, { bend: -18, color: HUE.gold }),
  ),
];
