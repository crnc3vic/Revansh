import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A tiptoe through a farm at night: a plucked bass, a banjo that answers, crickets, and a nosy whistle for the talk. */
export const SONG: Music = {
  tempo: 400,
  tracks: [
    {
      wave: "triangle",
      gain: 0.3,
      hold: 0.9,
      notes: [
        [40, _, _, _, 47, _, _, _, 43, _, _, 42, 40, _, _, _],
        [45, _, _, _, 52, _, _, _, 48, _, _, 47, 45, _, _, _],
        [40, _, _, _, 47, _, _, _, 43, _, _, 42, 40, _, _, _],
        [47, _, _, _, 46, _, _, _, 45, _, 43, _, 42, _, 39, _],
      ].flat(),
    },
    {
      wave: "sawtooth",
      gain: 0.028,
      hold: 0.55,
      notes: [
        [_, _, 64, _, _, 67, _, 71, _, _, _, _, 70, _, 71, _],
        [_, _, 64, _, _, 69, _, 72, _, _, _, _, 71, _, 69, _],
        [_, _, 64, _, _, 67, _, 71, _, _, 74, _, 73, _, 71, _],
        [_, _, 66, _, _, 69, _, 71, _, _, 75, _, _, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.016, hold: 0.3, notes: [126, 126, _, 126, _, _, _, _, 126, 126, _, 126, _, _, _, _] },
    { wave: "noise", gain: 0.05, hold: 0.4, above: 0.4, notes: [_, _, _, _, 90, _, _, _, _, _, _, _, 90, _, _, 90] },
    {
      wave: "sine",
      gain: 0.07,
      hold: 1.6,
      above: 0.4,
      notes: [
        [76, _, _, 79, _, _, 78, _, 76, _, _, _, _, _, _, _],
        [_, _, _, _, 81, _, _, 84, _, _, 83, _, 81, _, _, _],
        [76, _, _, 79, _, _, 78, _, 76, _, _, _, 71, _, _, _],
        [75, _, _, _, 78, _, _, _, 81, _, _, _, _, _, _, _],
      ].flat(),
    },
    { wave: "triangle", gain: 0.16, hold: 0.5, above: 0.8, notes: [28, _, 28, _, 28, _, 28, _] },
  ],
};
