import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A quick waltz for rooftops: plucked bass and chords, a whistled tune, and drums when it gets tight. */
export const SONG: Music = {
  tempo: 620,
  tracks: [
    {
      wave: "triangle",
      gain: 0.34,
      hold: 2.4,
      notes: [45, 52, 43, 50, 41, 48, 40, 47, 45, 52, 50, 53, 47, 44, 45, 40].flatMap((n) => [n, _, _, _, _, _]),
    },
    {
      wave: "triangle",
      gain: 0.07,
      hold: 1.3,
      notes: [
        [60, 64, 69],
        [59, 62, 67],
        [57, 60, 65],
        [56, 59, 64],
        [60, 64, 69],
        [57, 62, 65],
        [56, 59, 62],
        [57, 60, 64],
      ].flatMap((c) => [_, _, c, _, c, _, _, _, c, _, c, _]),
    },
    {
      wave: "sine",
      gain: 0.075,
      hold: 1.9,
      notes: [
        [76, _, _, _, 74, _, 72, _, _, _, 69, _],
        [71, _, _, _, 74, _, 79, _, _, _, _, _],
        [77, _, _, _, 76, _, 72, _, _, _, 69, _],
        [71, _, 72, _, 71, _, 68, _, _, _, _, _],
        [76, _, _, _, 74, _, 72, _, 74, _, 76, _],
        [77, _, _, _, 81, _, 77, _, _, _, 74, _],
        [71, _, _, _, 74, _, 80, _, _, _, 77, _],
        [76, _, _, _, _, _, 69, _, _, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.035, hold: 0.5, notes: [_, _, 120, _, 122, _] },
    { wave: "noise", gain: 0.09, hold: 0.9, above: 0.5, notes: [84, _, _, _, 98, _, _, _, 98, _, 98, _] },
    { wave: "square", gain: 0.028, hold: 0.9, above: 0.5, notes: [69, 72, 76, 81, 76, 72] },
    { wave: "triangle", gain: 0.3, hold: 1.1, above: 1, notes: [33, _, _, 33, _, 33] },
  ],
};
