/** Every number that affects play. Times in seconds. */
export const RULES = {
  /** With this many players or fewer, everyone draws twice. */
  smallGroup: 3,
  quickRounds: 3,
  /** The last drawing counts this many times. */
  lastCounts: 2,

  maxLength: 32,
  /** How often one player may send a title for one drawing, refused ones included. */
  sends: 5,
  /** The game adds its own titles until there are this many. */
  titles: 5,
  /** Lines that the artist may add during the vote. */
  extraLines: 3,

  truth: 3,
  believed: 2,
  /** For each believer of a title that the game wrote for somebody who wrote nothing. */
  understudy: 1,
  /** What the artist gets for each player who finds the truth, by number of players. */
  artist: { 3: 2, 4: 2, 5: 1, 6: 1, 7: 1, 8: 1 } as Record<number, number>,

  pick: 7,
  /** By number of players, because more players mean more drawings. */
  draw: { 3: 40, 4: 40, 5: 40, 6: 34, 7: 30, 8: 30 } as Record<number, number>,
  quickDraw: 30,
  vote: 20,
  /** Answers that arrive this long after zero still count, because phones are slower than the clock. */
  grace: 0.8,
  /** What is left when everybody has voted. */
  allDone: 1,
  /** The most that is left when one person keeps other people waiting. */
  lastVoter: 8,

  /** The show: a pause, one beat for each lie that fooled someone, the truth, then the points. */
  revealStart: 1.4,
  revealBeat: 1.5,
  revealPay: 1.2,
  revealEnd: 4,

  duels: 2,
  /** The titles can be read this long before the tied players may tap. */
  duelRead: 3,
  duel: 14,
  duelEnd: 4,
  /** Points a second with which the wall draws by itself. */
  duelPace: 22,
};
