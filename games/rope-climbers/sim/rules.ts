/** Every number that affects play. Lengths are in goats: one goat is about one unit wide and high. */
export const RULES = {
  sections: 9,
  quickSections: 3,
  /** The clock: a fixed part, and more for every goat, because a longer herd needs longer. */
  seconds: 180,
  secondsPerGoat: 6,
  quickSeconds: 60,
  quickSecondsPerGoat: 2.5,

  halfWidth: 0.45,
  height: 1.1,
  /** Height of the rope's knot above the hooves. */
  knot: 0.6,

  run: 7.5,
  acceleration: 80,
  airAcceleration: 34,
  swingAcceleration: 15,
  /** How strongly a goat that does nothing stands against a pull. */
  grip: 22,
  dizzyGrip: 7,
  gravity: 36,
  fallSpeed: 24,
  topSpeed: 26,
  jump: 13.6,
  /** What remains of the upward speed when Jump is released early. */
  jumpCut: 0.45,
  coyote: 0.1,
  buffer: 0.13,
  /** A goat that reaches this far over an edge pulls itself up. */
  mantle: 0.85,

  rope: 3.4,
  shortRope: 1.2,
  /** Even a goat that digs in lets go when a rope is stretched by this much. */
  tearLoose: 1.3,
  /** Goats that stand closer than this shuffle apart, at this speed. */
  elbowRoom: 1.05,
  shuffle: 3,
  reel: 3,
  payOut: 6,
  /** Swings per second of the rope as a spring, and how fast that calms down. */
  ropeSpring: 3.6,
  ropeCalm: 0.4,
  ropeRounds: 8,
  airMass: 1,
  groundMass: 3,

  kick: 9,
  kickEvery: 0.5,
  kickGain: 0.8,
  clingSeconds: 2.5,

  dizzySeconds: 4,
  /** A goat that was dizzy cannot be hit again for this long. */
  safeSeconds: 1.4,
  /** Nobody can be woken before this has passed, so that a hit is always seen. */
  dizzyLeast: 0.6,
  nudge: 1.25,

  /** Seconds that loose stone holds, and what every goat of the herd adds. */
  crumbleAfter: 0.7,
  crumblePerGoat: 0.25,
  crumbleBack: 3.2,
  bounce: 19.5,
  windWarning: 1,
  windSeconds: 1.8,
  windEvery: 5.5,
  windPush: 95,
  windAirPush: 13,

  /** The herd has fallen when nobody has had footing for this long. */
  lostAfter: 1.7,
  fallPause: 1.6,
  fallsBeforeEagle: 3,
  endPause: 3,
  /** Shares of the bells and of the clock that give a star each. */
  bellShare: 0.7,
  earlyShare: 0.25,
} as const;
