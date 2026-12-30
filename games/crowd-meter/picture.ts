import {
  area,
  arrow,
  dot,
  frame,
  HUE,
  hand,
  line,
  no,
  type Picture,
  phone,
  player,
  rect,
  star,
} from "@gamerr/kit/picture";

/** A few of the hundred. The first ones hold up a card for yes. */
const crowd = (x: number, y: number, count: number) =>
  Array.from({ length: 20 }, (_, i) => {
    const [cx, cy] = [x + (i % 5) * 58, y + Math.floor(i / 5) * 84];
    return dot(cx, cy, 17, "#c98f5c") + rect(cx - 21, cy + 16, 42, 34, i < count ? HUE.mint : HUE.haze, 8);
  }).join("");
const scale = (x: number, share: number) =>
  rect(x - 34, 40, 68, 320, HUE.ink, 34) + rect(x - 22, 352 - 300 * share, 44, 300 * share, HUE.mint, 22);

export const picture: Picture = [
  frame(
    "#33456b",
    crowd(335, 45, 13),
    phone(
      180,
      200,
      1.45,
      0,
      rect(-7, -78, 14, 156, HUE.haze, 7),
      rect(-7, 0, 14, 78, HUE.gold, 7),
      dot(0, 0, 21, HUE.gold),
    ),
    hand(190, 206, -25),
    arrow(44, 170, 44, 90, { width: 10 }),
    arrow(44, 230, 44, 310, { width: 10 }),
  ),
  frame(
    "#33456b",
    scale(275, 0.72),
    player(0, 100, 270, { size: 1.3 }),
    line("M176 270H237", "#f2442e", 12),
    area("M264 270l-30-20v40z", "#f2442e"),
    player(1, 385, 115, { mood: "happy", size: 1.1 }),
    arrow(470, 155, 470, 75, { color: HUE.gold, width: 14 }),
    star(540, 115, 1.1),
    player(3, 385, 290, { size: 1.1, mood: "scared" }),
    arrow(470, 250, 470, 330, { width: 14, color: HUE.haze }),
    no(540, 290),
  ),
];
