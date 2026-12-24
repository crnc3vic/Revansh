import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Drips and a creeping low clarinet. A shuffle joins with the goat, and hurried strings when the oil runs low. */
export const SONG: Music = {
  tempo: 380,
  tracks: [
    {
      wave: "triangle",
      gain: 0.3,
      hold: 1.8,
      // biome-ignore format: one bar on each line
      notes: [
        38, _, _, _, 41, _, _, 38, _, _, 44, _, 43, _, _, _,
        38, _, _, _, 41, _, _, 38, _, _, 36, _, 37, _, _, _,
        34, _, _, _, 38, _, _, 34, _, _, 41, _, 40, _, _, _,
        33, _, _, _, 37, _, _, 33, _, _, 40, _, 43, _, 40, _,
      ],
    },
    {
      wave: "sine",
      gain: 0.09,
      hold: 3,
      // biome-ignore format: one bar on each line
      notes: [
        _, _, 86, _, _, _, _, _, _, _, _, 81, _, _, _, _,
        _, _, _, _, _, 89, _, _, _, _, _, _, _, _, 80, _,
      ],
    },
    { wave: "noise", gain: 0.03, hold: 0.3, notes: [122, _, _, 118, _, _, 122, _] },
    {
      wave: "square",
      gain: 0.04,
      hold: 0.8,
      above: 0.4,
      // biome-ignore format: one bar on each line
      notes: [
        _, _, [62, 65], _, _, _, [62, 65], _, _, _, [62, 68], _, _, _, [62, 67], _,
        _, _, [58, 62], _, _, _, [58, 62], _, _, _, [57, 61], _, _, _, [57, 64], _,
      ],
    },
    { wave: "noise", gain: 0.08, hold: 0.6, above: 0.4, notes: [_, _, _, _, 96, _, _, _] },
    { wave: "sawtooth", gain: 0.03, hold: 0.7, above: 0.8, notes: [74, 77, 74, 80, 74, 79, 74, 77] },
    { wave: "triangle", gain: 0.3, hold: 0.7, above: 0.8, notes: [38, _, 38, _] },
  ],
};
