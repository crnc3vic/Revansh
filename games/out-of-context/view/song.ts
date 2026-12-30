import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Late at night: a lazy double bass in A minor and brushes. A muted organ joins while people guess, bells in the decider. */
export const SONG: Music = {
  tempo: 300,
  tracks: [
    {
      wave: "triangle",
      gain: 0.32,
      hold: 3.4,
      notes: [
        [45, _, _, _, _, _, 52, _, 48, _, _, _, 47, _, _, _],
        [41, _, _, _, _, _, 48, _, 45, _, _, _, 43, _, _, 42],
        [38, _, _, _, _, _, 45, _, 41, _, _, _, 38, _, _, _],
        [40, _, _, _, 44, _, _, _, 47, _, _, 46, 44, _, _, _],
      ].flat(),
    },
    // Brushes: a long stroke on the beat and two short ones behind it.
    { wave: "noise", gain: 0.026, hold: 2.6, notes: [100, _, _, _, 104, _, _, 110] },
    {
      wave: "sine",
      gain: 0.055,
      hold: 7,
      above: 0.4,
      notes: [
        [[60, 64, 67], _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
        [[57, 60, 64], _, _, _, _, _, _, _, _, _, [57, 62], _, _, _, _, _],
        [[57, 60, 65], _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
        [[56, 62, 64], _, _, _, _, _, _, _, [56, 59, 65], _, _, _, _, _, _, _],
      ].flat(),
    },
    {
      wave: "sine",
      gain: 0.07,
      hold: 2,
      above: 0.9,
      notes: [_, _, 76, _, _, 72, _, _, _, _, 77, _, _, 76, _, _],
    },
  ],
};
