/** Units: one is about half a person. Up is +y. Seconds, and units per second. */
export const RULES = {
  // Match
  readySeconds: 1.6,
  roundSeconds: 65,
  quickSeconds: 75,
  /** After the clock, someone who was just hit may still fall. */
  lastFlight: 1.6,
  betweenSeconds: 4,
  overSeconds: 2.4,
  rounds: 3,

  // Points
  knockout: 1,
  leaderKnockout: 2,
  ownFall: -1,
  /** A hit counts as yours for this long. */
  creditSeconds: 5,

  // The world. Beyond these lines a player is out.
  sideLine: 25.5,
  floorLine: -12,
  topLine: 22,
  respawnSeconds: 1.3,
  respawnY: 14,
  /** Nobody can be hit after a return, until this ends or they swat. */
  safeSeconds: 2.2,

  // Moving
  run: 11.5,
  runGain: 115,
  runStop: 150,
  airGain: 62,
  gravity: 46,
  fallMax: 25,
  jump: 22,
  hop: 19.5,
  buffer: 0.12,
  forgive: 0.1,
  dropSeconds: 0.22,

  // Umbrella
  glideFall: 3.6,
  ventRise: 11,
  ventHalf: 1.7,
  /** Above this height no wind lifts anyone further. */
  liftTop: 11.5,

  // Swat
  chargeFull: 0.6,
  chargeMax: 1.4,
  chargeFrom: 0.1,
  chargePace: 0.5,
  windup: 0.05,
  active: 0.1,
  recover: 0.2,
  /** After a swat that hit. */
  recoverHit: 0.08,
  step: 8,
  reach: 1.3,
  body: 0.8,
  clashGap: 0.35,

  // Weight
  weight: 100,
  weightMin: 20,
  weightPerHit: 9,
  launch: 11,
  launchLight: 25,
  drag: 1.05,
  stun: 0.13,
  stunPerSpeed: 0.013,

  // Wind. Strength is 1 for a breeze and 2 for a gale.
  windMin: 5.5,
  windMax: 8.5,
  /** The board shows the next wind this long before it comes. */
  forecast: 4,
  windTurn: 2.6,
  windFall: 1.7,
  windGlide: 5.6,
  windFlying: 7,
  /** A light player is carried this much more. */
  windLight: 0.8,

  // The storm that settles a tie
  stormWeight: 45,
  stormStart: 1,
  stormGrow: 0.36,
  /** From this strength on, wind also pushes people who stand. */
  stormPush: 2.2,
  stormShove: 3.6,

  freezeCharged: 0.04,
  freezeOut: 0.08,
} as const;
