import type { Music } from "@gamerr/kit/audio";

const _ = null;

/** Work in a port at dusk: a stubborn bass, clanking steel, and a horn line that joins in the rush. */
export const SONG: Music = {
  tempo: 456,
  tracks: [
    { wave: "triangle", gain: 0.36, hold: 1.5, notes: [38, _, _, 38, _, _, 41, _, 38, _, _, 38, _, 36, _, 33] },
    {
      wave: "sawtooth",
      gain: 0.022,
      hold: 5,
      notes: [[62, 65, 69], _, _, _, _, _, _, _, [60, 65, 69], _, _, _, _, _, _, _],
    },
    // Hammer on steel.
    { wave: "square", gain: 0.03, hold: 0.5, notes: [_, _, 86, _, _, 81, _, _, _, _, 86, _, _, _, 88, _] },
    { wave: "noise", gain: 0.13, hold: 0.8, notes: [_, _, _, _, 90, _, _, _, _, _, _, _, 90, _, _, 96] },
    { wave: "noise", gain: 0.045, hold: 0.3, notes: [122, _, 118, _] },
    {
      wave: "square",
      gain: 0.045,
      hold: 1.6,
      above: 0.9,
      notes: [74, _, 77, _, 74, _, 81, _, 79, _, 77, _, 72, _, 74, _],
    },
    { wave: "noise", gain: 0.05, hold: 0.25, above: 0.9, notes: [124] },
  ],
};
