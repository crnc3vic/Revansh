/** Every number that affects play. Lengths are in units; a kart is 4.4 long. */
export const RULES = {
  stages: 3,
  gatePoints: [5, 3, 2, 1],
  finishPoints: [10, 7, 5, 4, 3, 2, 1, 0],
  /** The last finish counts for half as much again. */
  lastFinishPoints: [15, 10, 8, 6, 4, 3, 2, 0],

  gridSeconds: 2.6,
  tableSeconds: 5,
  /** Time for the others once the winner is home. The pack is never far away. */
  finishSeconds: 2.5,
  stageLimitSeconds: 130,

  topSpeed: 42,
  acceleration: 1.6,
  /** Turn in radians a second at full stick. */
  turn: 1.5,
  /** Largest angle between a kart and the road. Nobody can turn round. */
  maxAngle: 0.85,
  grip: 7,
  brakeSpeed: 0.68,
  vergeSpeed: 0.7,

  slipstreamLength: 20,
  slipstreamSpeed: 1.06,
  /** Seconds in the slipstream for one piece of scarf. */
  pieceSeconds: 1.5,
  /** The same behind a kart that boosts. */
  towLength: 30,
  towPieceSeconds: 0.75,
  /** Half the width of a slipstream, right behind the kart. It widens with distance. */
  slipstreamHalf: 2,
  maxPieces: 3,

  boostSeconds: 0.9,
  boostSpeed: 1.35,

  ramSpeed: 0.72,
  shieldSeconds: 1.5,

  gravity: 44,
  hopSpeed: 13,
  hopRest: 0.35,
  leapSpeed: 19,
  /** A leap carries even a slow kart over the gap behind it. */
  leapMinSpeed: 36,
  leapGap: 22,
  /** A press this long before landing still counts. */
  buffer: 0.12,
  /** Above this height a kart passes over others and over obstacles. */
  clearHeight: 1,

  obstacleSpeed: 0.5,

  /** Two karts touch inside an oval of this size. */
  touchLength: 4.2,
  touchWidth: 2.9,
  bumpRest: 0.5,

  leash: 52,
  liftSeconds: 1.6,
  /** Where the balloon lets go, behind the leader. */
  liftBehind: 30,
} as const;
