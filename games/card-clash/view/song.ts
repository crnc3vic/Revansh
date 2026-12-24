import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A music box over a soft bass. The ticking of the clock is the drum, so there is none here. */
export const SONG: Music = {
  tempo: 330,
  tracks: [
    {
      wave: "triangle",
      gain: 0.2,
      hold: 3,
      notes: [
        [45, _, _, 52, _, _, 45, _, _, 52, _, _],
        [41, _, _, 48, _, _, 41, _, _, 48, _, _],
        [43, _, _, 50, _, _, 43, _, _, 50, _, _],
        [40, _, _, 47, _, _, 44, _, _, 47, _, _],
      ].flat(),
    },
    {
      wave: "sine",
      gain: 0.07,
      hold: 3,
      notes: [
        [76, _, _, 72, _, 74, 76, _, _, _, _, _],
        [77, _, _, 76, _, 72, 69, _, _, _, _, _],
        [74, _, _, 71, _, 72, 74, _, _, _, _, _],
        [71, _, _, 68, _, 71, 76, _, _, _, _, _],
      ].flat(),
    },
    {
      wave: "triangle",
      gain: 0.06,
      hold: 1,
      above: 0.6,
      notes: [57, 64, 69, 57, 64, 69, 57, 65, 69, 57, 65, 69, 59, 62, 67, 59, 62, 67, 56, 64, 68, 56, 64, 71],
    },
  ],
};
