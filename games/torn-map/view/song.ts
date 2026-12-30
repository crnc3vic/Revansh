import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Plucked strings that wander, and a hand drum. The same tune gets quicker as the clock runs down. */
const song = (tempo: number): Music => ({
  tempo,
  tracks: [
    {
      wave: "triangle",
      gain: 0.26,
      hold: 1.6,
      // biome-ignore format: one bar on each line
      notes: [
        57, _, 64, _, 69, _, 64, 72, _, 71, _, 64, 69, _, 64, _,
        53, _, 60, _, 65, _, 60, 69, _, 67, _, 60, 65, _, 64, _,
        50, _, 57, _, 62, _, 57, 65, _, 64, _, 57, 62, _, 60, _,
        52, _, 59, _, 64, _, 59, 68, _, 71, _, 68, 64, _, 59, _,
      ],
    },
    {
      wave: "sine",
      gain: 0.34,
      hold: 1.2,
      // biome-ignore format: one bar on each line
      notes: [45, _, _, _, _, _, 45, _, 45, _, _, _, 40, _, _, _],
    },
    { wave: "noise", gain: 0.05, hold: 0.35, notes: [_, _, _, _, 98, _, _, 104, _, _, 98, _, _, 104, 104, _] },
    {
      wave: "sawtooth",
      gain: 0.045,
      hold: 0.7,
      above: 0.45,
      // biome-ignore format: one bar on each line
      notes: [
        _, _, 81, _, _, _, 76, _, _, _, 81, _, _, 83, 84, _,
        _, _, 81, _, _, _, 77, _, _, _, 81, _, _, 79, 77, _,
        _, _, 77, _, _, _, 74, _, _, _, 77, _, _, 76, 74, _,
        _, _, 76, _, _, _, 71, _, _, _, 76, _, _, 80, 83, _,
      ],
    },
    { wave: "noise", gain: 0.07, hold: 0.4, above: 0.8, notes: [92, _, 100, _] },
  ],
});

export const SONGS = [song(330), song(400), song(480)] as const;
