import type { GameOption, TeamLook } from "@gamerr/kit";

export const OPTIONS = [
  { id: "time", values: ["usual", "double"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** Every number that changes how the game plays. Times are in seconds. */
export const RULES = {
  goal: { quick: 4, full: 10 },
  intro: 5,
  clue: 60,
  dial: 60,
  bet: 15,
  reveal: 7,
  /** After a turn without a clue. */
  skip: 2.5,
  /** Points by the distance between needle and target, the closest first. */
  zones: [
    { within: 4, points: 4 },
    { within: 10, points: 3 },
    { within: 17, points: 2 },
  ],
  /** For a right bet of the other team. */
  rightBet: 1,
  maxClue: 40,
  /** The target stays this far from both ends, so that the whole signal fits on the scale. */
  edge: 4,
  /** Both teams together. After the last turn more points win. */
  turns: 12,
  /** Turns that a tie may add. After these the closer team wins. */
  extra: 2,
};

export const TEAMS: readonly [TeamLook, TeamLook] = [
  { id: "short", color: "#e2553d" },
  { id: "long", color: "#2f73c9" },
];
