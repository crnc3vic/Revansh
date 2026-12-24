import type { GameOption } from "@gamerr/kit";

/** What the host can change. */
export const OPTIONS = [
  { id: "time", values: ["usual", "double"], usual: "usual" },
  { id: "cards", values: ["on", "off"], usual: "on" },
] as const satisfies readonly GameOption[];

/** Every number that affects play. Times in seconds. */
export const RULES = {
  /** Rounds of a full match: three with up to `fewPlayers`, two with more. */
  roundsFew: 3,
  roundsMany: 2,
  fewPlayers: 5,
  /** How often everybody types in a round. */
  turns: 2,
  /** How often in a quick match, which has one round, with more than four players. */
  quickTurns: 1,

  minLetters: 3,
  maxLetters: 15,
  /** So many words of the category's list must be clean for each player once all traps are set. */
  solvable: 10,
  options: 3,
  accusations: 3,
  /** A letter can be a jinx when so many clean words start with it. */
  jinxWords: 3,

  /** Times for input, doubled by the option "double". */
  setup: 30,
  again: 10,
  turn: 25,
  rush: 10,
  bet: 8,

  ready: 3,
  verdict: 4,
  /** What is left at least after a trap is cracked during a verdict, so that everybody sees it. */
  crackShown: 2.5,
  /** What is left once everybody has bet. Somebody may still object to the word. */
  allBet: 1.5,
  reveal: 7,
  revealEach: 0.9,
  scores: 5,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.6,

  duelRules: 3,
  duelRead: 3,
  duel: 25,
  duelEnd: 4.5,

  /** Points. All of them count twice in the last of several rounds. */
  clean: 100,
  caught: 50,
  betRight: 20,
  crack: 200,
  wrong: 50,
  uncracked: 150,
};
