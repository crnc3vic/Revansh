import type { GameOption } from "@gamerr/kit";

/** What the host can change. */
export const OPTIONS = [
  { id: "duels", values: ["1", "2", "3"], usual: "2", onlyFull: true },
  { id: "time", values: ["usual", "long"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** Every number that affects play. Times in seconds. */
export const RULES = {
  /** What a round is worth: the first one, and all after it. */
  firstRound: 1,
  laterRounds: 2,
  /** Lines in one answer of the last round. */
  setLines: 3,
  maxLength: 60,
  /** For each line of a set. */
  maxLine: 30,

  /** For every percent of the votes. */
  percent: 10,
  /** For more votes than the rival. In the last round everybody meets, and only the votes pay. */
  winner: 100,
  /** Instead of `winner`, for every single vote. It takes at least `sweepVotes`. */
  sweep: 250,
  sweepVotes: 2,
  /** A reheated answer earns this share of its points. */
  reheated: 0.5,

  intro: 3.5,
  /** Two prompts in the duels, one set in the last round, one line in the decider. All doubled by the option "long". */
  write: 90,
  writeSet: 90,
  writeDecider: 35,
  vote: 20,
  voteSet: 40,
  scores: 5.5,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,
  /** What is left when everybody has finished. */
  allDone: 1,
  /** The most that is left when half of the players wait, and when one person keeps the others waiting. */
  halfWritten: 35,
  lastWriter: 20,
  lastVoter: 8,
  lastVoterSet: 20,
  /** The most that the audience gets once all players have voted. */
  audience: 4,
};
