import type { GameOption } from "@gamerr/kit";

/** What the host can change. */
export const OPTIONS = [
  { id: "questions", values: ["5", "7", "10"], usual: "7", onlyFull: true },
  { id: "time", values: ["usual", "long"], usual: "usual" },
  { id: "pointing", values: ["off", "on"], usual: "off" },
] as const satisfies readonly GameOption[];

/** Every number that affects play. Times in seconds. */
export const RULES = {
  quickRounds: 2,
  /** The last question counts this many times. */
  lastCounts: 2,
  maxLength: 40,
  /** How often one player may send a lie for one question, refused ones included. */
  sends: 5,
  /** The game adds its own lies until there are this many answers. */
  answers: 5,

  truth: 1000,
  /** For each believer. */
  believed: 500,
  /** For each believer of a lie that the player got from "Lie for me". */
  borrowed: 250,
  /** Only when players point at the writer: for the right finger, and for each finger that misses the writer. */
  spotted: 500,
  escaped: 250,

  intro: 3,
  /** Times for input, doubled by the option "long". */
  write: 45,
  vote: 25,
  /** One believed lie: first who believed it, then who wrote it. */
  lie: 3.6,
  truthShow: 5,
  scores: 6,
  point: 15,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,
  /** What is left when everybody has answered. In Write there is time for a last change. */
  allDone: 1,
  allWritten: 3,
  /** The most that is left when one person keeps other people waiting. */
  lastWriter: 20,
  lastTap: 10,

  duels: 2,
  /** The fact can be read this long before the answers appear. */
  duelRead: 4,
  duel: 10,
  duelEnd: 4,
};
