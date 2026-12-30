import { bubble, frame, HUE, line, no, type Picture, phone, player, rect, sign, star, yes } from "@gamerr/kit/picture";

// Two words that are the same in every language we have. The secret rule is: no E.
export const picture: Picture = [
  frame(
    "#4a3a6b",
    phone(
      120,
      200,
      1.35,
      0,
      rect(-47, -84, 94, 168, HUE.pink, 6),
      sign(0, -10, "E", 90, "#fff"),
      line("M-36 36L36-56", HUE.ink, 11),
      rect(-14, 48, 28, 24, HUE.ink, 4),
      line("M-8 48v-6a8 8 0 0 1 16 0v6", HUE.ink, 5),
    ),
    player(1, 250, 320, { mood: "angry", look: [0.8, 0] }),
    player(0, 510, 310, { size: 1.2, look: [-0.7, -0.4] }),
    bubble(420, 115, 270, 110, [490, 250]),
    ...["H", "O", "T", "E", "L"].map((letter, i) =>
      sign(320 + i * 50, 115, letter, 62, letter === "E" ? HUE.pink : HUE.ink),
    ),
  ),
  frame(
    "#4a3a6b",
    rect(40, 40, 320, 110, HUE.paper, 12),
    ...["T", "A", "X", "I"].map((letter, i) => sign(98 + i * 68, 95, letter, 76, HUE.ink)),
    yes(360, 45, 1.2),
    player(0, 435, 95, { mood: "happy" }),
    star(520, 95, 1.3),
    rect(40, 230, 320, 110, HUE.paper, 12),
    ...["H", "O", "T", "E", "L"].map((letter, i) =>
      sign(88 + i * 56, 285, letter, 70, letter === "E" ? HUE.pink : HUE.ink),
    ),
    no(360, 235, 1.2),
    player(1, 435, 285, { mood: "happy" }),
    star(520, 285, 1.3),
  ),
];
