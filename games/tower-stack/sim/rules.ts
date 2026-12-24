/** Every number that affects play. Units are tower units, seconds and radians. A suitcase is 2.4 by 1.6. */
export const RULES = {
  rounds: 4,
  readySeconds: 3,
  playSeconds: 60,
  /** After the clock runs out, the tower has to stand for this long. */
  settleSeconds: 2,
  payoutSeconds: 6,

  /** Height of the bell line in each round, and what each player above four adds. */
  bell: [13, 14, 15, 16],
  bellQuick: 14,
  bellPerPlayer: 0.25,
  /** The Scales are harder, so their line is this much lower. */
  bellScales: 3,
  /** A piece must rest against the line for this long, slower than `calm`. */
  bellHold: 1.5,
  calm: 0.6,
  bellBonus: 5,
  /** A piece pays when it has stood for this long, and again at the end of the round if it still stands. */
  firmSeconds: 1.5,
  /** From then on every corner holds on to its neighbours with this force. A suitcase weighs 92. */
  firmGrip: 300,

  /** Half the width of the base with two players, and what each further player adds. */
  base: 3.6,
  basePerPlayer: 0.4,

  hookSpeed: 12,
  hookGrip: 14,
  /** How far a hook may leave the base on each side. */
  hookOver: 4,
  turnSpeed: 16,
  /** Space between the top of the tower and the lowest row of hooks, and between rows. */
  hookGap: 4.4,
  hookRow: 2.5,
  liftRate: 1.4,
  /**
   * The belt brings everyone a piece every so many seconds: with no players, and added by each. Pieces wait for
   * a player who takes longer, up to `nextStored` of them. So everyone has the same number, and haste gains nothing.
   */
  nextBase: 1.8,
  nextPerPlayer: 0.45,
  nextStored: 2,
  nextSoonest: 0.4,
  /** A press on Drop this long before the piece arrives still counts, and waits for a free way this long. */
  buffer: 0.15,
  waitForWay: 0.5,

  /** A train passes when this many seconds of the round are gone. It shakes the base, more each time. */
  trains: [11, 26, 41],
  trainSeconds: 2.6,
  trainWarning: 3,
  trainShake: [0.3, 0.36, 0.42],
  trainHertz: 1.1,

  gravity: 24,
  fallSpeed: 8,
  friction: 0.75,
  floor: -2.6,
  /** A lost piece disappears after this. */
  lostSeconds: 1.5,
  /** Four pieces lost inside this time are a topple. */
  toppleSeconds: 1.2,
  toppleCount: 4,
} as const;
