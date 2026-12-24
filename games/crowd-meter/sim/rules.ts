import type { GameOption } from "@gamerr/kit";

/** What the host can change. */
export const OPTIONS = [
  { id: "turns", values: ["auto", "1", "2", "3"], usual: "auto", onlyFull: true },
  { id: "time", values: ["usual", "long"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** Every number that affects play. Times in seconds. */
export const RULES = {
  /** Turns for each player: two up to this many players, otherwise one. */
  twoTurnsUpTo: 5,

  /** For the guess of the player whose turn it is: this, minus `perPoint` for each point off. */
  exact: 1000,
  perPoint: 40,
  /** For the right direction. */
  right: 200,
  /** For "much lower" and "much higher", when the truth is more than `far` away. */
  rightFar: 400,
  far: 15,

  question: 4,
  /** Times for input, doubled by the option "long". */
  guess: 30,
  challenge: 20,
  noGuess: 4,
  scores: 5,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,
  /** What is left when everybody has answered. */
  allDone: 0.8,
  /** The most that is left when one person keeps other people waiting. */
  last: 10,

  duelRead: 2,
  duel: 20,
  duelEnd: 6,
};
