import type { GameOption, TeamLook } from "@gamerr/kit";

export const OPTIONS = [
  { id: "time", values: ["usual", "double"], usual: "usual" },
  { id: "cards", values: ["own", "ready"], usual: "own" },
] as const satisfies readonly GameOption[];

export const ACTS = 3;

/** Every number that changes how the game plays. Times are in seconds. */
export const RULES = {
  quick: { own: 1, cards: 8, write: 30, turn: 30 },
  full: { own: 3, cards: 24, write: 60, turn: 45 },
  intro: 4,
  /** The rule of an act stands on the stage this long. */
  act: 6,
  /** The next player starts the clock. After this it starts by itself. */
  ready: 12,
  /** After a turn the others may still call a foul. */
  bow: 5,
  /** The cards that took the longest. */
  curtain: 9,
  maxCard: 30,
  /** Fouls in one turn. More would be a quarrel. */
  fouls: 2,
  /** After this many turns in a row without any tap an act ends, because nobody seems to be there. */
  idleTurns: 3,
};

export const TEAMS: readonly [TeamLook, TeamLook] = [
  { id: "comics", color: "#ffc247" },
  { id: "tragics", color: "#6fc3ff" },
];
