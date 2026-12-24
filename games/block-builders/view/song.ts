import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A quick island dance in six, in D. Plucked strings carry it, and the tune comes in as the ferry gets near. */
const CHORDS: [bass: number, up: number[]][] = [
  [38, [62, 66, 69]],
  [38, [62, 66, 69]],
  [43, [62, 67, 71]],
  [45, [61, 64, 69]],
  [35, [62, 66, 71]],
  [43, [62, 67, 71]],
  [45, [61, 67, 69]],
  [38, [62, 66, 69]],
];

export const SONG: Music = {
  tempo: 420,
  tracks: [
    { wave: "triangle", gain: 0.3, hold: 2, notes: CHORDS.flatMap(([b]) => [b, _, _, b + 7, _, _]) },
    { wave: "triangle", gain: 0.055, hold: 0.8, notes: CHORDS.flatMap(([, up]) => [_, up, up, _, up, up]) },
    {
      wave: "square",
      gain: 0.018,
      hold: 0.7,
      notes: [
        [74, _, 78, 81, _, 78],
        [76, 78, 76, 74, _, _],
        [79, _, 78, 76, _, 74],
        [73, _, 76, 81, _, _],
        [83, _, 81, 78, _, 74],
        [79, 81, 79, 78, _, 76],
        [73, 74, 76, 79, 76, 73],
        [74, _, _, 74, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.035, hold: 0.4, above: 0.3, notes: [118, _, 124, 120, _, 124] },
    {
      wave: "sawtooth",
      gain: 0.016,
      hold: 1.6,
      above: 0.6,
      notes: [
        [86, _, _, 85, _, 83],
        [81, _, _, _, _, _],
        [83, _, _, 81, _, 79],
        [76, _, _, _, _, _],
        [78, _, _, 83, _, 81],
        [79, _, _, _, _, _],
        [76, _, 78, 79, _, 73],
        [74, _, _, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.08, hold: 0.7, above: 0.6, notes: [92, _, _, 100, _, 92] },
  ],
};
