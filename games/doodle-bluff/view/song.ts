import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Log drums, a hollow hum and a bone flute. A second drum joins for the vote, rattles for the reveal and ties. */
export const SONG: Music = {
  tempo: 400,
  tracks: [
    {
      wave: "sine",
      gain: 0.34,
      hold: 1.6,
      notes: [
        [45, _, _, 45, _, _, 52, _, 45, _, _, 50, _, 48, _, _],
        [45, _, _, 45, _, _, 52, _, 43, _, _, 48, _, 47, _, _],
      ].flat(),
    },
    {
      wave: "triangle",
      gain: 0.1,
      hold: 9,
      notes: [[33, 45], ...Array<null>(15).fill(_), [31, 43], ...Array<null>(15).fill(_)],
    },
    {
      wave: "sine",
      gain: 0.09,
      hold: 3.2,
      notes: [
        [69, _, _, _, 72, _, 74, _, _, _, 72, _, 69, _, _, _],
        [_, _, _, _, _, _, 67, _, 69, _, _, _, _, _, _, _],
        [76, _, _, _, 74, _, 72, _, _, _, 69, _, 67, _, _, _],
        [_, _, _, _, _, _, 64, _, 69, _, _, _, _, _, _, _],
      ].flat(),
    },
    { wave: "noise", gain: 0.035, hold: 0.7, notes: [_, _, 100, _, _, 104, _, _] },
    { wave: "triangle", gain: 0.16, hold: 0.8, above: 0.4, notes: [57, _, 57, 60, _, 57, _, 62] },
    { wave: "noise", gain: 0.045, hold: 0.5, above: 0.9, notes: [118, 118, _, 122, 118, _, 122, _] },
  ],
};
