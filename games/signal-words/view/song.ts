import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A train on its rails: the wheels are the drum, and a slow bass walks along. More joins in while a team guesses. */
export const SONG: Music = {
  tempo: 400,
  tracks: [
    { wave: "noise", gain: 0.035, hold: 0.6, notes: [104, _, _, 98, 104, _, _, _, 104, _, _, 98, 104, _, _, _] },
    {
      wave: "triangle",
      gain: 0.26,
      hold: 3,
      notes: [
        [40, _, _, _, _, _, 47, _, 43, _, _, _, _, _, 47, _],
        [45, _, _, _, _, _, 52, _, 48, _, _, _, _, _, 47, _],
        [40, _, _, _, _, _, 47, _, 43, _, _, _, _, _, 47, _],
        [42, _, _, _, _, _, 47, _, 47, _, _, 45, 43, _, 42, _],
      ].flat(),
    },
    {
      wave: "sine",
      gain: 0.07,
      hold: 5,
      above: 0.5,
      notes: [
        [_, _, [59, 64], _, _, _, _, _, _, _, [59, 67], _, _, _, _, _],
        [_, _, [60, 64], _, _, _, _, _, _, _, [60, 69], _, _, _, _, _],
        [_, _, [59, 64], _, _, _, _, _, _, _, [62, 67], _, _, _, _, _],
        [_, _, [57, 66], _, _, _, _, _, _, _, [59, 63], _, _, _, _, _],
      ].flat(),
    },
  ],
};
