/** Every number that affects play. Distances are in squares, times in seconds. */
export const RULES = {
  rounds: 3,
  readySeconds: 1.6,
  playSeconds: 75,
  playSecondsQuick: 50,
  wonSeconds: 1.8,
  tableSeconds: 3.5,

  speed: 4.6,
  speedStep: 0.55,
  maxFeet: 2,
  reach: 3,
  maxReach: 6,
  charges: 2,
  maxCharges: 5,

  fuse: 2,
  /** Delay before a charge that was lit by fire goes off. */
  chain: 0.12,
  fire: 0.42,
  /** A press of Drop or Trick is remembered for this long. */
  buffer: 0.12,
  /** Fire reaches a player whose middle is this close to the middle of a burning square. */
  hitSize: 0.42,
  grabSize: 0.6,

  returnAfter: 2.5,
  shield: 2,
  /** The whole match stops for a moment at a knockout. */
  freeze: 0.06,

  hopSeconds: 0.36,
  snuffRange: 2.5,

  boxShare: 0.72,
  ribbonShare: 0.45,

  /** Lights out: when the outer ring falls, and the time between rings. */
  firstFall: 2.4,
  ringEvery: 1.7,
  lastRowEvery: 0.5,
  fallWarning: 1.5,

  knockout: 1,
  leaderKnockout: 2,
  lastStanding: 2,
  ownGoal: 1,
  lastRoundFactor: 2,
};

export type Item = "reach" | "charge" | "feet" | "hop" | "snuff" | "spark";
export type Trick = "hop" | "snuff" | "spark";

/** Everyone gets the same bag, in a different order. */
export const BAG: readonly Item[] = ["reach", "reach", "charge", "charge", "feet", "hop", "snuff", "spark"];

export const isTrick = (item: Item): item is Trick => item === "hop" || item === "snuff" || item === "spark";
