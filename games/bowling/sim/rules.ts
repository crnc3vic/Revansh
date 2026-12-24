/** Every number that affects play. The pins stand 0.34 apart, and the lane is a little wider than the pins. */
export const RULES = {
  frames: 10,
  quickFrames: 3,
  /** Points for all ten pins with one ball, and with two. Any other pin pays 1. */
  strike: 20,
  spare: 15,
  /** Every point in the last frame counts this often. */
  lastTimes: 2,

  /** Spins that a player can hold. A strike or a spare earns one. */
  spins: 2,
  /** How far the middle of a lane moves sideways with 0, 1, 2 and 3 or more bends on it. */
  bends: [0, 0.6, 0.8, 1],

  /** Bends on the lane of whoever leads alone, before anyone spends a spin. */
  crownBends: 1,

  /** Seconds to throw the first ball of the match, the first of a frame, and the second. */
  openingClock: 8.5,
  firstClock: 7,
  secondClock: 5,
  /** Fallen pins are swept away before the second ball. */
  sweepSeconds: 0.7,
  /** Between frames, while somebody can still pick a rival, and otherwise. */
  pickSeconds: 4,
  restSeconds: 2.2,
  endSeconds: 2.5,

  /** From the foul line to the first pin. */
  length: 7.5,
  halfWidth: 0.62,
  /** Where a ball arrives, in units to the side for each radian of flick. */
  aimGain: 2.6,
  /** A flick that bends less than this counts as straight, because thumbs move in arcs. */
  curveFree: 0.12,
  /** How far the most bent flick swings out halfway down the lane. */
  curveGain: 1.15,
  /** Finger speeds, in screen heights per second, for the slowest and the fastest ball. */
  slowFinger: 0.8,
  fastFinger: 4,
  slowBall: 4.6,
  fastBall: 7,
} as const;

/** The bodies at the end of the lane. */
export const PINS = {
  gap: 0.34,
  radius: 0.07,
  tall: 0.5,
  ballRadius: 0.14,
  /** Weight of the ball in pins. */
  ballWeight: 3,
  bounce: 0.4,
  /** A pin that is pushed slower than this only wobbles. */
  toppleSpeed: 0.35,
  friction: 2.8,
  /** Side walls beside the pins, and the edge where everything drops into the pit. */
  wall: 0.84,
  pit: 8.85,
  /** Parts of a step, so that nothing passes through a pin. */
  parts: 4,
  /** The longest that pins may move after the ball has arrived. */
  settleSeconds: 2.6,
} as const;
