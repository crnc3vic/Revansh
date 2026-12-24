/** Every number that affects play. Distances are in units; a car is about 3.4 long. */
export const RULES = {
  lapsQuick: 4,
  laps: 5,
  races: 3,
  points: [10, 7, 5, 4, 3, 2, 1, 0],
  /** The last race counts for half as much again. */
  lastRacePoints: [15, 10, 8, 6, 4, 3, 2, 0],

  gridSeconds: 2.6,
  tableSeconds: 5,
  /** Time for the others once the winner is home. */
  finishSeconds: 10,
  raceLimitSeconds: 90,

  topSpeed: 24,
  acceleration: 2.1,
  turn: 2.7,
  driftTurn: 3.7,
  grip: 8,
  driftGrip: 2.6,
  driftSpeed: 0.95,
  /** Top speed on soft ground, as a share. */
  vergeSpeed: 0.5,

  /** Seconds of drifting for a full boost. */
  chargeSeconds: 0.9,
  minCharge: 0.3,
  boostSeconds: 1.1,
  boostSpeed: 1.32,

  slipstreamRange: 13,
  slipstreamSeconds: 0.7,
  slipstreamSpeed: 1.15,

  carRadius: 1.6,
  bounce: 0.7,

  /** A car that makes no progress for this long is put back on the road. */
  stuckSeconds: 2,
  hopSeconds: 0.7,
} as const;
