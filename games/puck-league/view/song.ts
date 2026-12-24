import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A walking bass in three-step swing. Brushes join near the end of a set, and brass in overtime. */
export const SONG: Music = {
  tempo: 390,
  tracks: [
    {
      wave: "triangle",
      gain: 0.36,
      hold: 2.6,
      notes: [38, 41, 45, 47, 48, 47, 45, 41, 43, 46, 50, 52, 53, 50, 46, 40, 45, 49, 52, 55, 57, 55, 52, 49].flatMap(
        (n) => [n, _, _],
      ),
    },
    {
      wave: "triangle",
      gain: 0.06,
      hold: 1.6,
      notes: [
        [_, _, _, _, _, [60, 65, 69], _, _, _, _, _, _],
        [_, _, _, [60, 65, 69], _, _, _, _, _, _, _, _],
        [_, _, _, _, _, [58, 62, 65], _, _, _, _, _, _],
        [_, _, _, [58, 62, 67], _, _, _, _, _, _, _, _],
        [_, _, _, _, _, [61, 64, 67], _, _, _, _, _, _],
        [_, _, _, [61, 64, 70], _, [61, 64, 70], _, _, _, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.045, hold: 0.5, notes: [122, _, _, 122, _, 124] },
    { wave: "noise", gain: 0.09, hold: 0.8, above: 0.5, notes: [_, _, _, 96, _, _] },
    { wave: "noise", gain: 0.05, hold: 0.4, above: 0.5, notes: [_, _, 118] },
    {
      wave: "sawtooth",
      gain: 0.035,
      hold: 1.4,
      above: 1,
      notes: [74, _, 77, _, _, 81, _, _, 80, _, 77, _, 74, _, 72, _, _, 74, _, _, _, _, _, _],
    },
    { wave: "triangle", gain: 0.3, hold: 1, above: 1, notes: [31, _, _, _, _, 31] },
  ],
};
