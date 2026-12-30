/** Every number that affects play. Times in seconds. */
export const RULES = {
  /** Rounds of a full match, with few and with many players. */
  rounds: 3,
  roundsMany: 2,
  /** From this many players on. */
  many: 5,
  /** The last round of a full match counts this many times. */
  lastCounts: 2,
  maxLength: 30,
  /** An answer that repeats this many different words of its own question is refused. */
  copied: 3,

  /** For the right question. */
  right: 2,
  /** For the author, for each person who was wrong. Only when somebody was right. */
  fooled: 2,
  /** The same for an answer that the game lent. */
  fooledLent: 1,

  intro: 3,
  write: 45,
  guess: 14,
  /** The most that is left when one person keeps other people waiting. */
  lastWriter: 15,
  /** What is left when everybody has answered. */
  allDone: 1,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,

  reveal: 5,
  /** First who thought what, then the right question, then the points. */
  markAt: 1.7,
  payAt: 2.7,

  /** The answer of the decider stands alone for this long. Then the questions appear and the race is on. */
  duelRead: 3,
  duel: 10,
  duelEnd: 4,
};
