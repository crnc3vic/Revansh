import type { GameOption } from "@gamerr/kit";

/** Every number that affects play. One unit is one cell of the building grid, about one sock wide. */
export const WIDE = 32;
export const HIGH = 13;

/** What the host can change. */
export const OPTIONS = [
  { id: "target", values: ["15", "24", "40"], usual: "24", onlyFull: true },
  { id: "time", values: ["short", "usual", "long"], usual: "usual" },
  { id: "things", values: ["help", "mixed", "traps"], usual: "mixed" },
  { id: "gravity", values: ["moon", "usual", "heavy"], usual: "usual" },
] as const satisfies readonly GameOption[];

/** Rounds after which the leader wins, by the target. */
export const ROUNDS = { "15": 5, "24": 7, "40": 10 };

/** Seconds to pick, to place and to run. */
export const TIMES = {
  short: { pick: 6, place: 10, race: 22 },
  usual: { pick: 9, place: 16, race: 32 },
  long: { pick: 14, place: 28, race: 45 },
};

/** Moves the share of hazards in a pile, which also follows the last run. */
export const MORE_HAZARDS = { help: -0.35, mixed: 0, traps: 0.3 };

/** The rooms can be finished with each of these. */
export const PULL = { moon: 0.6, usual: 1, heavy: 1.2 };

export const RULES = {
  // Match
  quickRounds: 3,
  /** The last one who still builds gets this long. */
  lastPlace: 7,
  setSeconds: 2.2,
  /** Once a sock is in the drawer, limp or not, the drawer closes this soon. */
  closing: 9,
  /** When nobody is left who can finish, limp socks may still slide for this long. */
  lastSlide: 3,
  tallySeconds: 5,
  duelSeconds: 18,
  overSeconds: 2.4,

  // Points
  finish: 3,
  order: [3, 2, 1],
  only: 2,
  caught: 2,
  button: 2,
  comeback: 2,
  /** Rounds without reaching the drawer before a finish counts as a comeback. */
  failsForComeback: 2,
  slide: 1,

  // Sock
  halfWidth: 0.34,
  height: 0.94,
  /** Hazards must reach this far into a sock. */
  mercy: 0.12,
  /** From this tilt of the stick on, a sock runs at full speed. */
  fullTilt: 0.55,
  tiltDead: 0.12,
  run: 8.4,
  runGain: 95,
  runStop: 120,
  airGain: 62,
  gravity: 36,
  /** Softer pull at the top of a held jump, which gives time to aim. */
  hang: 0.62,
  hangSpeed: 2.4,
  /** Harder pull while rising after Jump was let go. */
  cut: 2.5,
  /** A tap still rises for this long, so that a lost moment on the network does not eat the jump. */
  leastRise: 0.09,
  fallGain: 1.12,
  fallMax: 19,
  jump: 15,
  /** A press this early still counts. */
  buffer: 0.16,
  /** A press this long after leaving an edge or a wall still counts. */
  coyote: 0.13,
  wallCoyote: 0.14,
  wallSlide: 4.6,
  wallUp: 14,
  wallAway: 8.6,
  /** After a wall jump the stick takes over again after this. */
  wallLock: 0.12,
  /** Feet this far below an edge still get up. */
  lip: 0.36,
  /** A head that clips a corner by this much slides past it. */
  corner: 0.32,

  // Limp sock
  limpRun: 4.6,
  limpJump: 9.6,
  limpBack: 0.9,

  floorLine: -1.7,

  // Building
  cursorSlow: 3.5,
  cursorFast: 19,
  grab: 2.4,

  // Things
  bounceUp: 21,
  bounceSide: 15,
  bounceSideUp: 10,
  shelfTravel: 4,
  shelfSeconds: 4.4,
  mothTravel: 4,
  mothSeconds: 2.9,
  mothRadius: 0.36,
  pegFirst: 1.1,
  pegEvery: 1.7,
  pegSpeed: 10.5,
  ballFirst: 0.9,
  ballEvery: 3.2,
  ballSpeed: 5.2,
  ballRadius: 0.42,
  ballSeconds: 6.5,
  ballsMost: 16,
  ironWarn: 0.32,
  ironFall: 70,
  ironRest: 0.45,
  ironRise: 4.2,
} as const;
