import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A barrel organ that has seen better days: a waltz with a wheezing bass and piping flutes. */
export const SONG: Music = {
  tempo: 330,
  tracks: [
    {
      wave: "triangle",
      gain: 0.26,
      hold: 1.6,
      // biome-ignore format: one bar in each group of six
      notes: [
        48, _, _, _, _, _, 43, _, _, _, _, _, 48, _, _, _, _, _, 43, _, _, _, _, _,
        41, _, _, _, _, _, 48, _, _, _, _, _, 43, _, _, _, _, _, 48, _, _, _, 43, _,
      ],
    },
    {
      wave: "square",
      gain: 0.02,
      hold: 0.9,
      // biome-ignore format: one bar in each group of six
      notes: [
        _, _, [60, 64, 67], _, [60, 64, 67], _, _, _, [59, 62, 67], _, [59, 62, 67], _,
        _, _, [60, 64, 67], _, [60, 64, 67], _, _, _, [59, 62, 65], _, [59, 62, 65], _,
        _, _, [60, 65, 69], _, [60, 65, 69], _, _, _, [60, 64, 67], _, [60, 64, 67], _,
        _, _, [59, 62, 65], _, [59, 62, 65], _, _, _, [60, 64, 67], _, _, _,
      ],
    },
    {
      wave: "square",
      gain: 0.03,
      hold: 1.3,
      // biome-ignore format: one bar in each group of six
      notes: [
        79, _, _, 76, 79, _, 77, _, 74, _, 71, _, 72, _, 76, _, 79, _, 74, _, _, _, _, _,
        81, _, _, 77, 81, _, 79, _, 76, _, 72, _, 74, _, 71, _, 74, 71, 72, _, _, _, _, _,
        84, _, _, 79, 84, _, 83, _, 79, _, 74, _, 76, _, 79, _, 84, _, 83, _, _, _, _, _,
        81, _, 84, _, 81, _, 79, _, 76, _, 72, _, 74, _, 77, 76, 74, 71, 72, _, _, _, _, _,
      ],
    },
    { wave: "noise", gain: 0.05, hold: 0.3, notes: [_, _, 104, _, 104, _] },
    { wave: "sine", gain: 0.05, hold: 0.8, above: 1, notes: [91, _, 88, _, 84, _, 88, _, 91, _, 95, _] },
    { wave: "noise", gain: 0.09, hold: 0.5, above: 1, notes: [86, _, _, _, 98, 98] },
  ],
};
