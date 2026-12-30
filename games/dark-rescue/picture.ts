import { area, arrow, dot, frame, HUE, heart, line, oval, type Picture, player, put, rect } from "@gamerr/kit/picture";

const goat = (x: number, y: number, size = 1) =>
  put(
    x,
    y,
    size,
    0,
    rect(-52, -20, 88, 48, HUE.paper, 22),
    rect(-44, 16, 13, 42, HUE.paper, 5),
    rect(-20, 16, 13, 42, HUE.paper, 5),
    rect(8, 16, 13, 42, HUE.paper, 5),
    rect(20, -52, 52, 40, HUE.paper, 16),
    line("M34-50q-4-22-20-24M48-52q0-20-14-28", HUE.sand, 9),
    dot(50, -36, 5, HUE.ink),
    area("M56-14l10 0l-6 18z", HUE.sand),
  );
const lamp = (x: number, y: number) =>
  rect(x - 13, y - 14, 26, 34, HUE.gold, 6) + line(`M${x - 9} ${y - 18}q9-16 18 0`, HUE.paper, 5);

export const picture: Picture = [
  frame(
    "#120a1c",
    oval(300, 260, 250, 118, "#6b4a2c"),
    oval(320, 260, 175, 82, "#b27c3a"),
    player(0, 400, 225, { size: 1.2, look: [-0.8, 0] }),
    lamp(332, 235),
    goat(195, 255, 1.1),
    arrow(110, 340, 360, 340, { bend: -14, width: 10 }),
    dot(52, 80, 7, HUE.gold),
    dot(76, 80, 7, HUE.gold),
    dot(540, 70, 7, HUE.gold),
    dot(562, 70, 7, HUE.gold),
  ),
  frame(
    "#120a1c",
    rect(80, 60, 440, 300, "#6b4a2c", 12),
    rect(100, 80, 400, 230, "#b27c3a", 6),
    line("M300 0V60", HUE.steel, 12),
    goat(302, 250, 1.1),
    player(0, 170, 252, { mood: "happy", size: 1.1 }),
    player(2, 442, 252, { mood: "happy", size: 1 }),
    heart(290, 125, 1.1),
    arrow(560, 300, 560, 110, { color: HUE.gold, width: 16 }),
    arrow(40, 300, 40, 110, { color: HUE.gold, width: 16 }),
  ),
];
