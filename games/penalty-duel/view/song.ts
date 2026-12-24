import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A supporters' band: tuba, claps and a cheeky clarinet. Drum rolls join when it counts double. */
export const SONG: Music = {
  tempo: 432,
  tracks: [
    {
      wave: "triangle",
      gain: 0.3,
      hold: 1.5,
      notes: [43, _, _, _, 50, _, _, _, 43, _, _, _, 50, _, 47, _, 48, _, _, _, 43, _, _, _, 50, _, _, _, 38, _, 42, _],
    },
    {
      wave: "square",
      gain: 0.026,
      hold: 0.7,
      notes: [_, _, [59, 62, 67], _, _, _, [59, 62, 67], _, _, _, [60, 64, 67], _, _, _, [57, 60, 66], _],
    },
    {
      wave: "triangle",
      gain: 0.09,
      hold: 1.1,
      // biome-ignore format: one bar in each row
      notes: [
        _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _,
        74, _, 71, _, 67, _, 71, _, 74, _, _, 76, 74, _, _, _, 72, _, 76, _, 79, _, 76, _, 74, _, 72, _, 69, _, _, _,
      ],
    },
    { wave: "noise", gain: 0.09, hold: 0.4, notes: [_, _, _, _, 98, _, _, _, _, _, _, _, 98, _, 98, _] },
    { wave: "noise", gain: 0.05, hold: 0.35, above: 1, notes: [104, 110] },
    { wave: "square", gain: 0.035, hold: 0.6, above: 1, notes: [79, _, 83, _, 86, _, 83, _] },
  ],
};
