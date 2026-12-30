/** Every number that affects play lives here. One unit is the way between two spots of a row. */
export const RULES = {
  /** A rack has at least this many pins. Wooden ones fill it up. */
  rack: 5,
  /** Pins in the rack of a play-off, all of them wooden. */
  fullRack: 7,

  /** The pins hop onto their spots. */
  lineSeconds: 1.5,
  chooseSeconds: 9,
  /** Everybody has chosen. A breath, and the ball goes. */
  readySeconds: 0.5,
  hopSeconds: 0.5,
  afterSeconds: 3.4,
  /** The moment of the first hit stands still. */
  freezeSeconds: 0.07,

  /** From the line to the front row, from there to the back row, and to the end of the pier. */
  length: 8,
  rowGap: 0.95,
  pier: 10.4,
  /** The pins hop when the ball has come this far, as a share of the way to the front row. */
  hopAt: 0.5,
  /** The ball fells a pin whose middle is nearer than this. Less than half the way between two spots. */
  reach: 0.74,

  /** Units to the side at the front row for each radian of the flick, and the most there is. */
  aim: 5.5,
  widest: 3,
  /** A flick that bends less than this counts as straight, because thumbs move in arcs. */
  curveFree: 0.12,
  /** How far the most bent ball swings out half way. */
  bend: 1.3,
  /** Finger speeds for the slowest and the fastest ball, and how long these take to the front row. */
  slowFinger: 1,
  fastFinger: 6,
  slowRoll: 2.6,
  fastRoll: 1.9,
  /** A bowler who does not flick gets this one, at most this far from the middle. */
  lazyRoll: 3.1,
  lazyWidth: 2,

  /** A pin falls backwards when it is pushed at least this much to the back, 0 to 1. */
  backwards: 0.5,
  /** It takes the pin along whose middle is this near to where it falls. */
  domino: 0.36,
  dominoSeconds: 0.22,
  /** A ball that passes a pin at less than this distance was close. */
  close: 0.95,

  bowlPoints: 1,
  standPoints: 2,
  clearPoints: 3,
  lastTimes: 2,
} as const;

/** Balls for each player, by number of players. */
export const ROUNDS = {
  full: [0, 0, 4, 3, 3, 2, 2, 2, 2],
  quick: [0, 0, 1, 1, 1, 1, 1, 1, 1],
};
