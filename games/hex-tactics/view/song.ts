import type { Music, MusicTrack } from "@gamerr/kit/audio";

/** Reads "57 . 64" as a note, a rest and a note. */
const line = (text: string) =>
  text
    .trim()
    .split(/\s+/)
    .map((n) => (n === "." ? null : Number(n)));

const pluck = (notes: string, gain: number, hold: number, above = 0): MusicTrack => ({
  wave: "triangle",
  gain,
  hold,
  above,
  notes: line(notes),
});

/** Gnomes on tiptoe: a plucked bass, a short tune in A minor, and a hurried drum when it counts. */
export const SONG: Music = {
  tempo: 440,
  tracks: [
    pluck(
      `45 . . . 52 . . . 45 . . . 52 . . .
       41 . . . 48 . . . 41 . . . 48 . . .
       38 . . . 45 . . . 41 . . . 45 . . .
       40 . . . 47 . . . 40 . 44 . 47 . . .`,
      0.3,
      1.7,
    ),
    pluck(
      `. . 69 . . . 72 71 69 . . . 64 . . .
       . . 69 . . . 72 74 72 . . . 65 . . .
       . . 74 . . . 77 76 74 . . . 69 . 72 .
       71 . . . 68 . . . 64 . . . . . . .`,
      0.12,
      1.5,
    ),
    { ...pluck(". . . . 57 . . . . . . . 57 . 60 .", 0.05, 1), wave: "square" },
    { wave: "noise", gain: 0.05, hold: 0.4, above: 0.5, notes: line("110 . 116 . 110 . 116 116") },
    pluck("81 . 76 . 81 . 76 . 84 . 81 . 76 . 72 .", 0.06, 1, 0.5),
  ],
};
