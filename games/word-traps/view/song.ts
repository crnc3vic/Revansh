import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** An office at night: a plucked bass on tiptoe, a clarinet that has doubts, and a typewriter that joins for the bets. */
export const SONG: Music = {
  tempo: 264,
  tracks: [
    {
      wave: "triangle",
      gain: 0.24,
      hold: 0.8,
      notes: [
        [38, _, _, 45, _, _, 41, _, 40, _, _, 45, _, _, 37, _],
        [38, _, _, 45, _, _, 41, _, 43, _, _, 46, _, 45, _, 33],
      ].flat(),
    },
    {
      wave: "square",
      gain: 0.035,
      hold: 1.4,
      notes: [
        [_, _, 62, _, 65, _, _, 69, _, _, _, _, _, _, _, _],
        [_, _, 64, _, 61, _, _, 57, _, _, _, _, _, _, _, _],
        [_, _, 62, _, 65, _, _, 70, _, 69, _, _, _, _, _, _],
        [_, _, 67, _, 65, _, 64, _, 61, _, 62, _, _, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.03, hold: 0.3, above: 0.5, notes: [112, _, 112, 108, _, 112, 112, _] },
    { wave: "sine", gain: 0.06, hold: 3, above: 0.5, notes: [74, _, _, _, 77, _, _, _, 73, _, _, _, 76, _, _, _] },
  ],
};
