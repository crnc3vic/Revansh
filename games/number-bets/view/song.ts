import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A slow swell with a plucked mandolin line. Bells join for the bets, and a low pulse for the dive. */
export const SONG: Music = {
  tempo: 336,
  tracks: [
    {
      wave: "sine",
      gain: 0.26,
      hold: 7,
      notes: [
        [45, _, _, _, _, _, _, _, 40, _, _, _, _, _, _, _],
        [41, _, _, _, _, _, _, _, 43, _, _, _, _, _, 40, _],
      ].flat(),
    },
    {
      wave: "triangle",
      gain: 0.1,
      hold: 1.6,
      notes: [
        [69, _, 72, _, 76, _, 72, _, 71, _, 74, _, 76, _, 71, _],
        [69, _, 72, _, 77, _, 72, _, 71, _, 74, _, 79, _, 76, 74],
      ].flat(),
    },
    {
      wave: "sine",
      gain: 0.07,
      hold: 5,
      above: 0.5,
      notes: [
        [_, _, _, _, 88, _, _, _, _, _, _, _, 83, _, _, _],
        [_, _, _, _, 89, _, _, _, _, _, 86, _, _, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.035, hold: 1.2, above: 1, notes: [100, _, _, 112] },
  ],
};
