import type { Music } from "@gamerr/kit/audio";

/** An opening night: walking bass, brushes and a lazy piano. A nervous clock joins for the last call. */
export const SONG: Music = {
  tempo: 372,
  tracks: [
    {
      wave: "triangle",
      gain: 0.3,
      hold: 2.4,
      // Three steps make a beat, so it swings.
      notes: [38, 41, 45, 47, 43, 47, 50, 46, 48, 52, 55, 53, 45, 49, 52, 44].flatMap((n) => [n, null, null]),
    },
    {
      wave: "sine",
      gain: 0.09,
      hold: 3.4,
      notes: [
        [60, 65, 69],
        null,
        null,
        null,
        null,
        [60, 65, 69],
        ...Array<null>(6).fill(null),
        [59, 65, 69],
        null,
        null,
        null,
        null,
        [59, 65, 71],
        ...Array<null>(6).fill(null),
        [59, 64, 67],
        null,
        null,
        null,
        null,
        [59, 64, 69],
        ...Array<null>(6).fill(null),
        [61, 67, 70],
        null,
        null,
        null,
        null,
        [61, 65, 70],
        ...Array<null>(6).fill(null),
      ],
    },
    { wave: "noise", gain: 0.03, hold: 0.8, notes: [112, null, null, 112, null, 118] },
    { wave: "noise", gain: 0.05, hold: 0.5, notes: [null, null, null, 98, null, null] },
    { wave: "square", gain: 0.03, hold: 0.3, above: 1, notes: [93, null, null, 86, null, null] },
    { wave: "triangle", gain: 0.07, hold: 0.8, above: 1, notes: [62, null, 62, 65, null, 62] },
  ],
};
