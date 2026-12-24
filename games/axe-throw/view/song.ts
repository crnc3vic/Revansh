import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** A stomp, a plucked bass and a small fiddle line. Claps and a drone join before the bell. */
export const SONG: Music = {
  tempo: 432,
  tracks: [
    { wave: "triangle", gain: 0.36, hold: 1.1, notes: [38, _, _, 45, 38, _, 41, _, 43, _, _, 50, 45, _, 43, 41] },
    { wave: "noise", gain: 0.14, hold: 0.6, notes: [70, _, _, _] },
    { wave: "noise", gain: 0.07, hold: 0.4, notes: [_, _, 112, _] },
    {
      wave: "sawtooth",
      gain: 0.03,
      hold: 1.4,
      notes: [
        ...[62, _, 65, _, 69, _, _, 67, 65, _, 62, _, 60, _, _, _],
        ...[62, _, 65, _, 69, _, _, 72, 74, _, 72, _, 69, _, _, _],
        ...[_, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
      ],
    },
    { wave: "noise", gain: 0.1, hold: 0.5, above: 0.5, notes: [_, _, 96, _, _, _, 96, 96] },
    { wave: "square", gain: 0.03, hold: 0.7, above: 0.5, notes: [74, 74, 77, 74] },
  ],
};
