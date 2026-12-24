import type { GameOption } from "@gamerr/kit";
import type { Level } from "@gamerr/kit/questions";

/** What the host can change. */
export const OPTIONS = [
  { id: "time", values: ["usual", "long"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** One length of a match. */
interface Plan {
  /** The level of each question before the corridor. */
  levels: readonly Level[];
  /** Steps from the end of the corridor to the door. */
  door: number;
  /** The steps where the living and the ghosts begin. */
  start: number;
  ghostStart: number;
  /** Questions in the corridor at most. */
  most: number;
}

export const PLANS: Record<"full" | "quick", Plan> = {
  full: { levels: [1, 2, 1, 2, 3, 2, 3, 2], door: 10, start: 3, ghostStart: 2, most: 15 },
  quick: { levels: [1, 2, 2], door: 7, start: 3, ghostStart: 2, most: 8 },
};

/** The levels in the corridor, again and again. */
export const CORRIDOR: readonly Level[] = [1, 2, 2, 3];

/** Every number that affects play. Times in seconds. */
export const RULES = {
  /** Long timers give this many times the time for everything that players do. */
  long: 2,

  /** The question stands alone for a moment, so that nobody wins by tapping early. */
  read: 2.5,
  answer: 15,
  corridorAnswer: 12,
  /** Who chose what, and the right answer. */
  right: 5,
  corridorRight: 3,

  /** Until the right answer lights up. Phones wait for it too. */
  rightAt: 0.9,

  /** The danger room opens, and the TV says what to do. */
  door: 4,
  keys: 10,
  look: 4,
  remember: 16,
  /** After the last player has chosen, until something happens. */
  done: 1,
  fate: 5,
  /** Until it shows who died. */
  fateAt: 1.8,

  corridor: 5,
  walk: 3.6,
  /** Until a ghost takes a life, after everybody has gone their step. */
  swapAt: 1.1,
  leave: 5,
  /** Inputs that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.6,

  correct: 500,
  speed: 500,
  /** For guests and ghosts who play along in the danger room without being in danger. */
  watcher: 100,

  keyCount: 5,
  symbols: 5,
  /** Symbols to choose from. */
  allSymbols: 8,
};
