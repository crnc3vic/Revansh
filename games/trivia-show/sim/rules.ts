import type { GameOption } from "@gamerr/kit";
import { type Level, TOPIC_IDS } from "@gamerr/kit/questions";
import type { Text } from "../text/en.ts";

/** What the host can change. */
export const OPTIONS = [
  { id: "topic", values: ["mixed", ...TOPIC_IDS], usual: "mixed" },
] as const satisfies readonly GameOption[];

/** Every number that affects play lives here. Times are in seconds. */
export const RULES = {
  start: 100,
  right: { 1: 100, 2: 200, 3: 300 } satisfies Record<Level, number>,
  /** A good call pays less when the question is hard, because then being wrong is no surprise. */
  goodCall: { 1: 150, 2: 100, 3: 75 } satisfies Record<Level, number>,
  badCall: 50,
  finale: 2,

  title: 2.6,
  pick: 8,
  picked: 0.6,
  read: 2.5,
  answer: 15,
  /** The first answer stays on the phone this long, so that a double tap does not make a call. */
  settle: 0.5,
  call: 6,
  duelAnswer: 12,
  duelsAtMost: 4,
  end: 4.5,
};

/** Moments of the reveal, counted from its start. */
export const BEATS = { right: 1.5, calls: 3.1, pointsAfterCalls: 5.3, rest: 2.6 };

export interface Round {
  name: keyof Text["rounds"];
  /** The player in last place chooses the topic. */
  choice: boolean;
  levels: Level[];
  worth: number;
}

export const FULL: Round[] = [
  { name: "warmUp", choice: false, levels: [1, 1, 2, 3], worth: 1 },
  { name: "two", choice: true, levels: [1, 2, 2, 3], worth: 1 },
  { name: "three", choice: true, levels: [2, 2, 3, 3], worth: 1 },
  { name: "last", choice: false, levels: [2], worth: RULES.finale },
];

export const QUICK: Round[] = [
  { name: "quick", choice: false, levels: [1, 2], worth: 1 },
  { name: "last", choice: false, levels: [2], worth: RULES.finale },
];
