import type { GameOption } from "@gamerr/kit";

/** What the host can change. */
export const OPTIONS = [
  { id: "rounds", values: ["3", "5", "7"], usual: "5", onlyFull: true },
  { id: "time", values: ["usual", "long"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** Every number that affects play. Times in seconds. */
export const RULES = {
  quickRounds: 2,
  laps: 2,
  /** A larger group draws one lap only: enough lines for a picture, and nobody waits for fifteen lines. */
  lapsUpTo: 6,
  quickLapsUpTo: 5,
  /** Long timers give this many times the time for everything that players do. */
  long: 2,

  secret: 5,
  line: 20,
  /** A look at each new line before the next player begins. */
  rest: 0.9,
  talk: 60,
  quickTalk: 30,
  /** What is left at most when more than half of the flock wants to vote. */
  talkEnds: 10,
  vote: 20,
  allVoted: 1,
  /** The TV shows the votes, one after the other. */
  count: 5,
  showVote: 0.4,
  guess: 20,
  reveal: 8,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,

  /** Numbers in one line. All lines of a round together must fit into one message to a phone. */
  lineInk: 370,
  maxLength: 40,

  outsider: 3,
  flock: 1,
};
