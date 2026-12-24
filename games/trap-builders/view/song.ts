import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Tiptoeing: plucked bass, a clarinet-like tune that stops and looks round, and brushes. Drums join when it gets tight. */
export const SONG: Music = {
  tempo: 440,
  tracks: [
    {
      wave: "triangle",
      gain: 0.3,
      hold: 1.2,
      notes: [
        [45, _, _, _, 52, _, _, _, 48, _, _, _, 52, _, 51, _],
        [50, _, _, _, 57, _, _, _, 53, _, _, _, 57, _, 56, _],
        [45, _, _, _, 52, _, _, _, 48, _, _, _, 52, _, _, _],
        [52, _, _, _, 47, _, _, _, 44, _, 47, _, 40, _, _, _],
      ].flat(),
    },
    {
      wave: "square",
      gain: 0.034,
      hold: 1.1,
      notes: [
        [_, _, 69, _, 72, _, 76, _, 75, 76, _, _, 72, _, _, _],
        [_, _, 74, _, 77, _, 81, _, 80, 81, _, _, 77, _, _, _],
        [_, _, 69, _, 72, _, 76, _, 79, _, 78, _, 77, _, 76, _],
        [75, _, 76, _, _, _, 71, _, 68, _, _, _, 64, _, _, _],
      ].flat(),
    },
    {
      wave: "triangle",
      gain: 0.05,
      hold: 0.6,
      notes: [_, _, [60, 64], _, _, _, [60, 64], _, _, _, [57, 62], _, _, _, [59, 62], _],
    },
    { wave: "noise", gain: 0.035, hold: 0.5, notes: [_, _, 116, _, _, _, 116, 112] },
    { wave: "noise", gain: 0.1, hold: 0.8, above: 0.5, notes: [80, _, _, _, 98, _, _, 80, _, _, 80, _, 98, _, _, _] },
    { wave: "noise", gain: 0.045, hold: 0.4, above: 0.9, notes: [110, 110, 114, 110] },
    { wave: "triangle", gain: 0.06, hold: 0.8, above: 0.9, notes: [81, 84, 88, 84] },
  ],
};
