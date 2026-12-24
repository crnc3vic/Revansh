import type { Music } from "@gamerr/kit/audio";

const _ = null;

const BASS = [36, 43, 36, 43, 41, 48, 36, 43, 43, 38, 43, 38, 36, 43, 36, 31];
const CHORDS = [
  [64, 67, 72],
  [64, 67, 72],
  [65, 69, 72],
  [64, 67, 72],
  [65, 67, 71],
  [65, 67, 71],
  [64, 67, 72],
  [64, 67, 72],
];

/** A brass band that walks uphill: tuba, horns off the beat, a yodelling tune, and drums when time runs out. */
export const SONG: Music = {
  tempo: 456,
  tracks: [
    { wave: "triangle", gain: 0.34, hold: 1.7, notes: BASS.flatMap((n) => [n + 12, _]) },
    { wave: "sawtooth", gain: 0.022, hold: 0.8, notes: CHORDS.flatMap((c) => [_, c, _, c]) },
    {
      wave: "triangle",
      gain: 0.085,
      hold: 1.5,
      notes: [
        [72, _, 76, _],
        [79, _, 88, 79],
        [81, _, 77, _],
        [79, _, _, _],
        [74, _, 77, _],
        [83, _, 79, 77],
        [76, 79, 76, 74],
        [72, _, _, _],
        [72, _, 76, _],
        [79, _, 88, 79],
        [81, 84, 81, 77],
        [79, _, 76, _],
        [77, _, 74, _],
        [71, _, 74, 77],
        [84, _, 79, _],
        [84, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.03, hold: 0.4, notes: [_, 118] },
    { wave: "noise", gain: 0.1, hold: 0.8, above: 0.5, notes: [82, _, 98, _, 82, 82, 98, _] },
    { wave: "square", gain: 0.022, hold: 0.7, above: 0.5, notes: [84, 79, 76, 79] },
    { wave: "noise", gain: 0.05, hold: 0.4, above: 1, notes: [108, 108, 112, 108] },
  ],
};
