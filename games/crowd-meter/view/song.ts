import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A sneaky theatre tune: a walking bass, short organ chords, and finger clicks when it gets close. */
export const SONG: Music = {
  tempo: 372,
  tracks: [
    {
      wave: "triangle",
      gain: 0.24,
      hold: 1.5,
      notes: [
        [38, _, _, 41, _, _, 43, _, _, 44, _, _],
        [45, _, _, 43, _, _, 41, _, _, 40, _, _],
      ].flat(),
    },
    {
      wave: "square",
      gain: 0.035,
      hold: 0.8,
      notes: [
        [_, _, 65, _, _, _, _, _, 65, _, _, 68],
        [_, _, 69, _, _, _, _, _, 67, _, 65, _],
      ].flat(),
    },
    {
      wave: "sine",
      gain: 0.08,
      hold: 2,
      above: 0.4,
      notes: [
        [77, _, _, _, _, 80, _, _, 79, _, _, _],
        [77, _, _, _, _, 74, _, _, 73, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.05, hold: 0.4, above: 0.4, notes: [_, _, _, 116, _, _] },
  ],
};
