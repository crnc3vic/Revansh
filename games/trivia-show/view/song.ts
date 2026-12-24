import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A sly walking bass with brushes. The clock layer joins when time runs out. */
export const SONG: Music = {
  tempo: 464,
  tracks: [
    {
      wave: "triangle",
      gain: 0.36,
      hold: 1.7,
      notes: [
        [45, _, 48, _, 50, _, 51, _],
        [52, _, 50, _, 48, _, 43, _],
        [45, _, 52, _, 57, _, 55, _],
        [53, _, 52, _, 47, _, 44, _],
      ].flat(),
    },
    {
      wave: "square",
      gain: 0.03,
      hold: 0.6,
      notes: [
        [_, _, _, [60, 64, 69], _, _, _, _],
        [_, _, _, _, _, [60, 63, 69], _, _],
        [_, _, _, [60, 64, 67], _, _, _, _],
        [_, [59, 62, 68], _, _, _, [59, 62, 65], _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.035, hold: 0.8, notes: [118, _, 122, 120, 118, _, 122, _] },
    { wave: "noise", gain: 0.05, hold: 0.5, notes: [_, _, 104, _, _, _, 104, _] },
    { wave: "square", gain: 0.05, hold: 0.3, above: 0.5, notes: [81, _, 76, _] },
    { wave: "noise", gain: 0.06, hold: 0.25, above: 0.5, notes: [124] },
  ],
};
