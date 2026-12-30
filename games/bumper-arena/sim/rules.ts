/** Every number that affects play. Lengths are in tiles of about 2.5 units, times in seconds. */
export const RULES = {
  rounds: 3,
  openSeconds: 50,
  openSecondsQuick: 40,
  /** The open bath ends early when less than this share of the floor is left. */
  leastFloor: 0.4,

  radius: 1.02,
  walk: 8.5,
  /** How quickly a hippo follows the stick, per second. Low values slide. */
  grip: 7.5,
  dashGrip: 1.6,
  stunGrip: 3.8,
  /** Share of the stick that still works right after a hit. */
  stunWalk: 0.3,
  chargeWalk: 0.45,

  chargeTime: 0.7,
  tapSpeed: 9,
  fullSpeed: 22,
  dashTime: 0.28,
  /** After a launch, before the next charge can start. */
  rest: 1,
  /** A press this early still counts. */
  buffer: 0.12,

  bounce: 0.9,
  /** Extra push of a launched hit. */
  punch: 1.05,
  stunTime: 0.65,
  /** Power is closing speed as a share of a full launch. */
  cancelPower: 0.6,
  crackPower: 0.5,
  breakPower: 0.8,
  shakeTime: 0.7,

  /** The edge stops a hippo that is slower than this. A little more than walking. */
  edgeSpeed: 10,
  /** Time over water before a fall. Lets a full launch cross one missing tile. */
  grace: 0.14,
  fallTime: 0.4,
  swimTime: 2.2,
  swim: 7,
  swimGrip: 4,
  climbTime: 0.5,
  safeTime: 1.5,
  creditTime: 3,

  splashPoints: 1,
  crownPoints: 2,
  standPoints: 2,
  finalStandPoints: 4,

  readyTime: 2,
  gatherTime: 1.8,
  crumbleTime: 14,
  /** Tiles warn for this long when the last stand takes them. */
  crumbleShake: 1,
  wonTime: 2,
  tableTime: 4.5,

  /** Freeze of the whole match on a hard hit. */
  freeze: 0.05,
  freezeEvery: 0.6,
} as const;

/** Half the size of the water. */
export const POOL = { x: 23.5, y: 14.6 };
