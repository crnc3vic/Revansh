import type { Music } from "@gamerr/kit/audio";

const _ = null;

const bar = (root: number, fifth: number) => [root, _, _, _, fifth, _, root, _, _, _, root, _, fifth, _, _, _];
const chop = (...notes: number[]) => [_, _, notes, _, _, _, notes, _, _, _, notes, _, _, _, notes, notes];

/** Wheels over rails: a minor tune with a rolling bass. Layers join as the tower gets closer to the bell. */
export const SONG: Music = {
  tempo: 470,
  tracks: [
    {
      wave: "triangle",
      gain: 0.34,
      hold: 1.8,
      notes: [
        ...bar(45, 52),
        ...bar(45, 52),
        ...bar(50, 57),
        ...bar(45, 52),
        ...bar(41, 48),
        ...bar(43, 50),
        ...bar(45, 52),
        ...bar(40, 47),
      ],
    },
    // Two knocks and a rest, as wheels cross the gaps between rails.
    { wave: "noise", gain: 0.05, hold: 0.7, notes: [96, _, 100, _, _, _, _, _] },
    {
      wave: "square",
      gain: 0.022,
      hold: 0.8,
      notes: [
        ...chop(57, 60, 64),
        ...chop(57, 60, 64),
        ...chop(57, 62, 65),
        ...chop(57, 60, 64),
        ...chop(57, 60, 65),
        ...chop(59, 62, 67),
        ...chop(57, 60, 64),
        ...chop(56, 59, 64),
      ],
    },
    {
      wave: "triangle",
      gain: 0.12,
      hold: 1.7,
      above: 0.35,
      notes: [
        ...[76, _, _, 74, 72, _, 74, _, 76, _, _, _, 81, _, _, _],
        ...[79, _, _, 76, 72, _, 74, _, 76, _, _, _, _, _, _, _],
        ...[77, _, _, 76, 74, _, 76, _, 77, _, _, _, 81, _, _, _],
        ...[80, _, _, 81, 76, _, _, _, 72, _, _, _, _, _, _, _],
        ...[72, _, _, 74, 76, _, 77, _, 81, _, _, _, 77, _, _, _],
        ...[79, _, _, 77, 76, _, 74, _, 71, _, _, _, 74, _, _, _],
        ...[72, _, _, 71, 69, _, 72, _, 76, _, _, _, 72, _, _, _],
        ...[71, _, _, 72, 74, _, 71, _, 68, _, _, _, _, _, _, _],
      ],
    },
    { wave: "noise", gain: 0.05, hold: 0.4, above: 0.6, notes: [122, _, 124, 122] },
    { wave: "noise", gain: 0.11, hold: 0.9, above: 0.8, notes: [_, _, _, _, 92, _, _, _] },
    { wave: "sawtooth", gain: 0.03, hold: 0.9, above: 0.8, notes: [57, _, 57, 57, _, 57, 60, _] },
  ],
};
