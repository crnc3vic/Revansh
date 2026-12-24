/** Every number that affects play. Lengths in squares, times in seconds, speeds in squares per second. */
export const RULES = {
  depths: 3,
  /** Oil at the start of a mine, by depth. It burns one a second. When it is gone, the mine is lost. */
  oil: [90, 98, 115],
  /** Fewer hands need more time. Added for each player below four. */
  oilPerMissing: 12,
  /** From this many players on there are always two badgers. */
  crowd: 5,
  /** Spilled when somebody is knocked down. */
  spill: 5,
  /** A mine that is lost can be tried again, once in a full match. */
  retries: 1,
  briefSeconds: 5.6,
  /** Of the briefing, how long the mine is still lit. */
  lightsOn: 4.4,
  endSeconds: 4.5,

  run: 4.3,
  carry: 3.9,
  /** Share of full speed up to which steps make no sound. */
  quiet: 0.6,
  /** Boots: seconds to reach full speed. */
  start: 0.09,
  size: 0.3,
  buffer: 0.12,
  /** How far a hand reaches for things on the floor. */
  reach: 0.85,

  /** Knocked down: crawls, and gets up alone after this long. */
  down: 14,
  crawl: 1.1,
  helpReach: 1.15,
  helpSeconds: 1.2,
  /** Nobody can knock you down again for this long. */
  safe: 1.6,

  /** Own candle, and the beam of the lamp. */
  glow: 1.95,
  /** The lift is always lit. The goat knows it, and trots in from this many steps. */
  liftGlow: 3.4,
  liftCalls: 4,
  beam: 7.5,
  beamHalf: 0.44,

  whistle: { noise: 8, every: 1, calls: 6, moth: 3.5 },
  bell: { throws: 5, fly: 0.45, rings: 4.5, noise: 10 },
  rope: { length: 5.5, wide: 0.75, pull: 0.45, every: 1.2 },
  horn: { radius: 9, shows: 4, every: 7 },
  stepNoise: 5,

  goat: {
    /** Seconds beside the pen to untie the goat. */
    untie: 1.2,
    trot: 3.7,
    walk: 2.7,
    bolt: 4.6,
    boltSeconds: 1.8,
    hears: 11,
    near: 1.05,
    /** Seconds in the dark before the first bleat, and between two. */
    brave: 2.2,
    noise: 6.5,
  },

  badger: {
    walk: 1.7,
    chase: 3.75,
    /** Sees this far when you are lit, and when you are in the dark. */
    lit: 5.2,
    dark: 2.6,
    half: 0.62,
    /** Seconds of looking before a chase. */
    notice: 0.4,
    loses: 1.4,
    looks: 1.6,
    rests: 3,
    grab: 0.62,
    hears: 9,
  },
  mole: { digs: 3.1, wander: 0.9, warn: 0.75, hits: 1.15, rests: 2.6 },
  moth: { fly: 1.7, sees: 9, away: 13, sits: 9 },
  vent: { every: 3.4, on: 1.1, warn: 0.7 },
  /** A trodden board breaks after this long. */
  boards: 0.7,

  door: { opens: 5, closes: 2.2 },
  /** With the goat in the lift, the others have this long. */
  liftWaits: 12,
  /** Share of the oil that must be left for the third star. */
  thrifty: 0.35,
} as const;
