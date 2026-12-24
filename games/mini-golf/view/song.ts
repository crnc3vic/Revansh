import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A lazy plucked tune over a walking bass. Clicks like a sewing machine join when time runs out. */
export const SONG: Music = {
  tempo: 432,
  tracks: [
    {
      wave: "triangle",
      gain: 0.3,
      hold: 1.5,
      notes: [
        43,
        _,
        _,
        50,
        _,
        _,
        47,
        _,
        48,
        _,
        _,
        55,
        _,
        _,
        52,
        _,
        45,
        _,
        _,
        52,
        _,
        _,
        48,
        _,
        50,
        _,
        _,
        57,
        54,
        _,
        50,
        _,
      ],
    },
    {
      wave: "triangle",
      gain: 0.12,
      hold: 1.1,
      notes: [
        ...[_, 74, _, 71, _, 67, 71, _, _, 76, _, 72, _, 67, _, _],
        ...[_, 72, _, 69, _, 64, 69, _, 74, _, 72, _, 69, 66, _, _],
        ...[_, 74, _, 79, _, 78, 74, _, _, 76, _, 72, 74, 76, _, _],
        ...[_, 72, 76, _, 81, _, 79, _, 78, _, 74, _, 69, _, _, _],
      ],
    },
    {
      wave: "sine",
      gain: 0.05,
      hold: 5,
      notes: [[62, 67, 71], _, _, _, _, _, _, _, [60, 64, 67], _, _, _, _, _, _, _],
    },
    { wave: "noise", gain: 0.04, hold: 0.4, notes: [_, _, 116, _, _, _, 116, 112] },
    { wave: "noise", gain: 0.06, hold: 0.22, above: 1, notes: [122, 114] },
    { wave: "square", gain: 0.03, hold: 0.5, above: 1, notes: [79, _, 83, _, 86, _, 83, _] },
  ],
};
