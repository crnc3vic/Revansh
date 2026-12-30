import type { GameOption } from "@gamerr/kit";

/** What the host can change. */
export const OPTIONS = [
  { id: "questions", values: ["ready", "own"], usual: "ready" },
  { id: "rounds", values: ["5", "8", "12"], usual: "8", onlyFull: true },
] as const satisfies readonly GameOption[];

/** Every number that affects play. Times in seconds. */
export const RULES = {
  quickRounds: 3,
  /** Votes of one player in a round. Both may go to the same person, and none to oneself. */
  votes: 2,
  /** For a right guess about the own votes. "Some" is the comfortable answer, so it pays least. */
  pays: { most: 3, some: 1, none: 3 },
  /** For naming who gets the most, in the last round only. */
  tip: 3,

  maxLength: 80,
  write: 50,
  /** The question stands alone on the TV. */
  read: 2.6,
  vote: 35,
  /** With the extra question of the last round. */
  voteLast: 45,
  /** The most that is left when only one person is missing. */
  lastVoter: 12,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,
  /** What is left when everybody has finished. */
  allDone: 0.6,
};
