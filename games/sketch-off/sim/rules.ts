import type { GameOption } from "@gamerr/kit";

/** How often everybody draws at once in a full match. */
export const OPTIONS = [
  { id: "shows", values: ["0", "1", "3"], usual: "1", onlyFull: true },
] as const satisfies readonly GameOption[];

/** Every number that affects play. */
export const RULES = {
  /** Two people are named and everyone looks up. No secret yet. */
  readySeconds: 3,
  drawSeconds: 45,
  /** The first right guess leaves at most this much time, so nobody who is done waits long. */
  lastCallSeconds: 18,
  /** For guessers who were right at the last moment and still have to say which page helped. */
  voteSeconds: 4,
  revealSeconds: 6.5,

  /** A right guess, and the extra for being first and second. */
  guess: 3,
  early: [2, 1],
  /** What an artist gets for each guesser their page convinced, by number of players. Few guessers pay more. */
  credit: { 3: 5, 4: 4, 5: 3, 6: 2, 7: 2, 8: 1 } as Record<number, number>,
  finalRound: 2,

  /** When everybody draws at once. `vote` is what each vote pays. */
  show: { callSeconds: 4.5, paintSeconds: 35, judgeSeconds: 15, prizeSeconds: 8, vote: 2 },

  /** Share of the drawing time after which a letter appears, for words of at least that many letters. */
  letters: [
    { after: 0.45, from: 3 },
    { after: 0.65, from: 5 },
    { after: 0.8, from: 8 },
  ],

  /** A full match gives everyone two turns with the pen, or four in a small group. */
  smallGroup: 4,
  /** A quick match shares about this much time between its rounds. */
  quickSeconds: 205,
  quickDraw: { min: 20, max: 32 },

  /** Guesses that can be sent at once, and how many come back per second. */
  guessBurst: 5,
  guessesPerSecond: 1,
  maxGuessLength: 24,
};
