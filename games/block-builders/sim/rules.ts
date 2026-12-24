/** Every number that affects play. Units are paving stones (a crab is about two wide) and seconds. */
export const RULES = {
  days: 3,
  introSeconds: 3,
  /** Seconds to build on each map, and the share of it in a quick match. */
  workSeconds: { quay: 80, canal: 91, walls: 78 },
  quick: 0.95,
  planSeconds: 84,
  /** A bigger team gets less of that time, for 1 to 8 crabs. */
  rush: [1, 0.92, 0.92, 0.91, 0.85, 0.8, 0.77, 0.75],
  /** The ferry docks, and families walk to their houses. */
  dockSeconds: 7,

  /** Active plots for 1 to 8 crabs, and how many of them have two floors on each day. */
  plots: [1, 2, 3, 4, 5, 5, 6, 6],
  tall: [0, 0.2, 0.5],
  /** From this many crabs on, every day counts as one day later. */
  crowd: 6,
  /** Share of all families that need a home for one, two and three stars. */
  stars: [0.6, 0.8, 1],

  crab: 0.9,
  speed: 8.4,
  acceleration: 16,
  /** The same on a wet floor. */
  slippery: 2.2,
  dashSpeed: 19,
  dashSeconds: 0.17,
  dashEvery: 1,
  stunSeconds: 0.7,
  /** A press this long before something is in reach still counts. */
  buffer: 0.15,

  /** Gap between a crab's middle and the edge of a plot or a stand. */
  reach: 1.65,
  /** The same for something on the ground, from middle to middle. */
  pickReach: 2,
  beamLength: 3.6,
  beamAlone: 0.42,
  beamTogether: 0.88,

  /** How fast you walk with it, and how far it flies. */
  carry: {
    stone: { pace: 0.8, throw: 8.5 },
    log: { pace: 0.75, throw: 7.5 },
    beam: { pace: 0.42, throw: 0 },
    tiles: { pace: 0.88, throw: 8.5 },
    door: { pace: 0.85, throw: 8.5 },
    bucket: { pace: 0.9, throw: 7 },
    rock: { pace: 0.5, throw: 5 },
    goat: { pace: 0.7, throw: 8 },
  },
  throwSpeed: 15,
  /** A throw bends towards a friend or a house within this angle, and flies this much further. */
  aimAngle: 0.5,
  aimExtra: 2.5,
  catchReach: 2,
  splash: 2.6,

  /** Seconds of hammering for one crab. Two do it in about 60% of the time, three in 45%. */
  wallWork: 2.6,
  frameWork: 1.8,
  roofWork: 1.8,
  sawWork: 1.8,
  pipeWork: 1.8,
  helpers: [0, 1, 1.7, 2.2],

  /** A family calls its wish out loud after the house has waited this long for its door. */
  wishPatience: 14,

  warnSeconds: 4,
  gustSeconds: 4.5,
  /** Push on an empty-handed crab, per second. Loads hold you down. */
  gustPush: 15,
  gustCarry: 7,
  gustLoose: 6,
  puddleGrow: 0.5,
  puddleMax: 3.2,
  goatSpeed: 4.6,
  goatEats: 1.4,
  goatRest: 2.2,
  goatStays: 26,
  /** A fire takes one part of the house every so often, and dies after three. */
  burnEvery: 6,
  burnsAtMost: 3,

  /** Loose things on the block. The oldest disappears. */
  looseMax: 22,
} as const;
