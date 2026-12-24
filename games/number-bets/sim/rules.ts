import type { GameOption } from "@gamerr/kit";

/** What the host can change. */
export const OPTIONS = [
  { id: "questions", values: ["5", "7", "10"], usual: "7", onlyFull: true },
  { id: "time", values: ["usual", "long"], usual: "usual" },
  { id: "bank", values: ["quarter", "half", "all"], usual: "half" },
] as const satisfies readonly GameOption[];

/** The part of the bank that a player may bet before the last question. */
export const LIMITS = { quarter: 0.25, half: 0.5, all: 1 };

/** Every number that affects play. Times in seconds. */
export const RULES = {
  quickRounds: 2,
  /** A guess has at most this many digits. */
  digits: 10,
  /** How often one player may send a guess for one question. */
  sends: 5,

  chip: 100,
  freeChips: 2,
  /** What the middle field pays for one chip. Each step away from it adds 1. */
  middleOdds: 2,
  maxOdds: 5,
  tooHighOdds: 6,
  /** For the guess that wins. */
  ownGuess: 300,

  intro: 2.5,
  /** Times for input, doubled by the option "long". */
  guess: 30,
  bet: 30,
  /** Nobody guessed. */
  skipped: 4,
  /** All chips fall onto the fields. */
  chips: 3,
  scores: 6,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,
  /** What is left when everybody has answered. A guess has time for a last change. */
  allGuessed: 2.5,
  allBet: 0.8,
  /** The most that is left when one person keeps other people waiting. */
  last: 10,

  duelRead: 2,
  duel: 20,
  duelEnd: 5,
};
