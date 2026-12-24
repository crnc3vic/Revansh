import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Drops that fall in a cave, over one long low tone. A soft beat joins in while somebody has to answer. */
export const SONG: Music = {
  tempo: 340,
  tracks: [
    {
      wave: "sine",
      gain: 0.2,
      hold: 14,
      notes: [
        [38, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
        [34, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
        [41, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
        [36, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
      ].flat(),
    },
    {
      wave: "triangle",
      gain: 0.08,
      hold: 1.5,
      notes: [
        [_, _, 74, _, _, _, _, 81, _, _, _, _, 77, _, _, _],
        [_, _, _, _, 74, _, _, _, _, 82, _, _, _, _, 77, _],
        [_, _, 72, _, _, _, _, 81, _, _, _, _, _, 77, _, _],
        [_, 76, _, _, _, _, 79, _, _, _, _, _, 72, _, _, _],
      ].flat(),
    },
    {
      wave: "triangle",
      gain: 0.2,
      hold: 1.6,
      above: 0.5,
      notes: [50, _, _, 50, _, _, 53, _, 50, _, _, 50, _, _, 48, _],
    },
    { wave: "noise", gain: 0.03, hold: 0.5, above: 0.5, notes: [_, _, 100, _, _, _, 100, _] },
  ],
};
