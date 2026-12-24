import type { GameOption, TeamLook } from "@gamerr/kit";

export const OPTIONS = [
  { id: "time", values: ["usual", "double"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** Every number that changes how the game plays. Times are in seconds. */
export const RULES = {
  intro: 6,
  /** What the TV shows after a word has opened, and between two turns. */
  open: 2.4,
  turn: 2.6,
  /** The arrival, or the boiler, gets a longer look. */
  end: 4.5,
  /** After every right word the team has at least this long for the next one. */
  more: 30,
  /** A choice has to stand this long, so that a slip of the thumb can be taken back. */
  settle: 1.6,
  /** What is left of the clue time once enough of the waiting players have pushed. */
  hurried: 25,
  /** Words that a team may open beyond the number of its clue. */
  extra: 1,
  maxNumber: 9,
  maxClue: 20,
  /** Longest word on the board. */
  maxWord: 10,
};

export interface Size {
  columns: number;
  rows: number;
  /** Words of the team that begins. The other team has one fewer. */
  first: number;
  clue: number;
  guess: number;
  /** Turns of both teams together. After the last one the shorter list wins. */
  turns: number;
}

export const SIZES: Record<"quick" | "full", Size> = {
  quick: { columns: 4, rows: 4, first: 5, clue: 45, guess: 45, turns: 6 },
  full: { columns: 5, rows: 5, first: 9, clue: 90, guess: 90, turns: 14 },
};

export const TEAMS: readonly [TeamLook, TeamLook] = [
  { id: "early", color: "#ffab2e" },
  { id: "owls", color: "#5fb4ff" },
];
