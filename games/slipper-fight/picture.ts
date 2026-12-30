import { area, arrow, burst, crown, frame, HUE, line, type Picture, pad, player, put } from "@gamerr/kit/picture";

const slipper = (x: number, y: number, turn: number, color: string) =>
  put(
    x,
    y,
    1,
    turn,
    area("M-48 8Q-52-16-26-16H20Q50-14 50 6Q50 20 30 20H-34Q-46 20-48 8z", color),
    area("M2-18Q34-34 50 4Q36 14 4 14z", HUE.paper),
  );

export const picture: Picture = [
  frame(
    "#c9b48c",
    player(0, 110, 130, { size: 1.3, mood: "angry" }),
    line("M185 100h40M185 130h60M185 160h40", "#fff", 8),
    slipper(300, 130, -12, "#f2442e"),
    arrow(365, 130, 435, 130, { color: HUE.ink }),
    player(1, 510, 130, { size: 1.2, mood: "scared" }),
    pad(190, 310, { press: "a", push: [0.9, 0], two: true }),
  ),
  frame(
    "#c9b48c",
    player(0, 120, 240, { size: 1.5, mood: "happy" }),
    crown(120, 168, 1.4),
    arrow(530, 90, 225, 170, { bend: 50, color: HUE.ink, dash: "2 24" }),
    slipper(395, 135, 160, "#f2442e"),
    burst(440, 175, 28),
    player(1, 440, 235, { mood: "out", turn: 80 }),
    player(2, 330, 330, { mood: "out", turn: 100 }),
    player(3, 530, 330, { mood: "out", turn: 80 }),
  ),
];
