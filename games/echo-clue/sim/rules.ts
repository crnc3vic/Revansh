import type { GameOption } from "@gamerr/kit";

export const OPTIONS = [
  { id: "time", values: ["usual", "double"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** Every number that changes how the game plays. Times are in seconds. */
export const RULES = {
  words: { quick: 4, full: 13 },
  intro: 5,
  clue: 30,
  guess: 30,
  /** What is left of the clue time once only one bat is still writing. */
  lastWriter: 12,
  /** The echoes meet. Only then the guesser may answer. */
  meet: 3.4,
  reveal: 4.6,
  end: 4,
  /** With fewer writers than this, each of them gives two clues. */
  fewWriters: 3,
  /** Phones without a seat may write too, until so many clues hang in the cave. */
  maxClues: 10,
  maxClue: 16,
  maxGuess: 24,
  /** Share of the words that a team needs for one, two and three stars. One star is a win. */
  stars: [0.45, 0.65, 0.85],
};
