import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Lounge swing in three: a walking bass, brushes and a vibraphone. An organ joins in the last frame. */
export const SONG: Music = {
  tempo: 400,
  tracks: [
    {
      wave: "triangle",
      gain: 0.32,
      hold: 2.4,
      notes: [
        ...[45, _, _, 48, _, _, 52, _, _, 54, _, _],
        ...[50, _, _, 54, _, _, 57, _, _, 56, _, 53],
        ...[47, _, _, 50, _, _, 54, _, _, 56, _, _],
        ...[52, _, _, 50, _, _, 47, _, 46, 44, _, _],
      ],
    },
    { wave: "noise", gain: 0.05, hold: 0.7, notes: [118, _, _, 114, _, 118] },
    { wave: "noise", gain: 0.05, hold: 1.4, notes: [_, _, _, 104, _, _] },
    {
      wave: "sine",
      gain: 0.12,
      hold: 3.4,
      notes: [
        ...[_, _, 76, _, _, 72, _, _, 74, 76, _, _, _, _, _, 78, _, 76, 74, _, _, 69, _, _],
        ...[_, _, 74, _, _, 71, _, _, 78, 76, _, _, 80, _, 78, 76, _, _, _, _, _, _, _, _],
        ...[81, _, _, 79, _, 76, _, _, 72, _, _, _, _, _, 78, _, _, 81, _, _, 74, _, _, _],
        ...[_, _, 71, 74, _, 78, _, _, 83, _, _, 80, _, _, 76, _, _, _, _, _, _, _, _, _],
      ],
    },
    {
      wave: "triangle",
      gain: 0.045,
      hold: 1.2,
      notes: [
        _,
        _,
        [60, 64, 67],
        _,
        _,
        _,
        _,
        _,
        [60, 64, 67],
        _,
        _,
        _,
        _,
        _,
        [60, 66, 69],
        _,
        _,
        _,
        _,
        _,
        [60, 66, 69],
        _,
        _,
        _,
      ],
    },
    { wave: "noise", gain: 0.1, hold: 0.5, above: 0.5, notes: [_, _, _, 92, _, _, _, _, _, 92, _, 92] },
    { wave: "square", gain: 0.022, hold: 5, above: 0.5, notes: [[69, 72], _, _, _, _, _, [69, 74], _, _, _, _, _] },
  ],
};
