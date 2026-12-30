import { area, arrow, burst, frame, HUE, line, type Picture, pad, player, put, rect, star } from "@gamerr/kit/picture";

const roof = (x: number, w: number) =>
  rect(x, 280, w, 120, "#4a4468") +
  rect(x - 14, 262, w + 28, 26, HUE.coral, 6) +
  rect(x + 36, 312, 36, 46, HUE.gold) +
  rect(x + w - 72, 312, 36, 46, HUE.gold);
const umbrella = (x: number, y: number, turn: number, color: string) =>
  put(
    x,
    y,
    1,
    turn,
    area("M-62 0a62 58 0 0 1 124 0q-20-16-41 0q-20-16-42 0q-20-16-41 0z", color),
    line("M0-4V62q0 14 14 12", HUE.paper, 7),
  );

export const picture: Picture = [
  frame(
    "#1f3658",
    roof(50, 500),
    player(0, 210, 208, { size: 1.15, mood: "angry" }),
    umbrella(315, 180, 78, HUE.gold),
    line("M262 100Q330 90 372 128", HUE.paper, 9),
    player(1, 460, 208, { size: 1.15, mood: "scared" }),
    burst(398, 206, 32),
    pad(130, 84, { press: "b", push: [0.9, 0], two: true, size: 0.75 }),
  ),
  frame(
    "#1f3658",
    roof(-30, 330),
    player(0, 160, 208, { size: 1.25, mood: "happy" }),
    star(60, 110, 1.4),
    line("M340 60h120q34 0 30-26M320 105h90M350 150h70", "#bcd6f0", 10),
    player(1, 460, 215, { mood: "scared", turn: 40, size: 1.1 }),
    arrow(290, 215, 385, 195, { width: 12, color: HUE.gold }),
    arrow(510, 270, 540, 370, { bend: 12, color: HUE.pink }),
  ),
];
