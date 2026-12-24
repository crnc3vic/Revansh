import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A sneaking walking bass with brushes. A vibraphone joins for the vote, and a ride when fingers point. */
export const SONG: Music = {
  tempo: 384,
  tracks: [
    {
      wave: "triangle",
      gain: 0.3,
      hold: 3,
      notes: [
        [38, _, _, _, 41, _, _, _, 43, _, _, _, 44, _, _, _],
        [45, _, _, _, 43, _, _, _, 41, _, _, _, 40, _, _, 37],
        [38, _, _, _, 45, _, _, _, 48, _, _, _, 47, _, _, _],
        [46, _, _, _, 45, _, _, _, 40, _, _, _, 37, _, _, _],
      ].flat(),
    },
    // Brushes, with the lazy second stroke of swing.
    { wave: "noise", gain: 0.035, hold: 1.4, notes: [_, _, _, _, 108, _, _, 112] },
    {
      wave: "sine",
      gain: 0.11,
      hold: 5,
      above: 0.5,
      notes: [
        [[65, 69], _, _, _, _, _, _, 72, _, _, _, _, _, _, _, _],
        [_, _, _, _, [64, 67], _, _, _, _, _, _, 69, _, _, _, _],
        [[65, 69], _, _, _, _, _, _, 74, _, _, 72, _, _, _, _, _],
        [_, _, _, _, [61, 67], _, _, _, _, _, _, _, 64, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.04, hold: 0.8, above: 1, notes: [122, _, _, _, 122, _, _, 122] },
  ],
};
