/** Every number that affects play. Lengths are in units, half a tile each. Times are in seconds. */
export const RULES = {
  voteTime: 9,
  helpTime: 6,
  readyTime: 1.3,
  wonTime: 1.5,
  /** After this long the leaders play a decider. */
  matchSeconds: 360,
  matchSecondsQuick: 75,

  walk: 9.5,
  /** How quickly a player follows the stick, per second. */
  grip: 28,
  iceGrip: 1.6,
  /** Right after a push. */
  pushGrip: 2.5,
  coffee: 1.22,
  goldSlow: 0.78,
  /** What a player may hit, and what a slipper may hit. Smaller than they look. */
  radius: 0.72,
  slipperRadius: 0.42,
  /** What walls and other players stop. */
  body: 0.8,
  /** A press this early still counts. */
  buffer: 0.12,

  throwSpeed: 22,
  range: 12,
  homeSpeed: 21,
  /** How close a slipper must come to be back in the hand. */
  catchReach: 1.1,
  pickReach: 1.35,
  /** Radians. */
  aimHelp: (7 * Math.PI) / 180,
  aimReach: 15,

  slapNotice: 2.7,
  slapReach: 2.9,
  slapTime: 0.12,
  slapRest: 0.3,
  /** Half of the angle that a slap covers. */
  slapWide: 1.35,

  dashSpeed: 27,
  dashTime: 0.17,
  dashRest: 1.1,
  pushSpeed: 21,
  pushTime: 0.3,
  /** For this long a push into the water counts as a hit. */
  pushCredit: 1.2,

  /** Time over water before a fall. Long enough to turn back after a dash that was a little too long. */
  grace: 0.2,
  outsideTime: 1.5,
  /** When the dotted line starts to close, is small, and is gone. */
  lineStart: 6.5,
  lineSmall: 14.5,
  lineGone: 17,
  lineSmallX: 5.5,
  lineSmallY: 4.5,
  /** Share of the way that "closing time" takes. */
  lineSqueeze: 0.25,
  /** Fastest move of the line, in shares of its way per second. */
  lineSpeed: 0.3,

  firstJar: 2.5,
  nextJar: 5,
  jarReach: 1.5,
  powers: 3,

  fireTime: 1.6,
  fireRadius: 0.75,
  fireEvery: 1.4,
  iceTime: 4,
  iceRadius: 1.5,
  iceEvery: 1.6,
  blastRadius: 2.7,
  blastFuse: 0.45,
  saleSpread: 0.2,
  /** How far a slipper on a string may fly, and how fast it turns. */
  stringRange: 34,
  stringTurn: 6.5,
  callReach: 2,
  potAfter: 0.7,
  twinRest: 5,
  twinTime: 2.2,
  glassesTime: 4,
  /** After a tray broke. */
  traySafe: 0.5,

  goldRound: 45,
  goldBack: 2,
  backSafe: 1.2,

  shuffleTime: 5,
  huntTime: 18,
  propWalk: 5,
  propRadius: 0.95,
  plainProps: 14,
  foundPoints: 1,
  hiddenPoints: 2,

  /** Points behind the leader before the group's trays are handed out. */
  behind: 2,
  /** The whole match stops for a moment when a round is decided, and never otherwise, so that controls stay quick. */
  freeze: 0.11,
} as const;

export const MODES = ["last", "hits", "teams", "gold", "hide"] as const;
export type Mode = (typeof MODES)[number];

export function target(mode: Mode, players: number, quick: boolean): number {
  switch (mode) {
    case "last":
      return quick ? 2 : ([10, 8, 7, 6, 6, 5, 5][players - 2] ?? 6);
    case "hits":
      return quick ? 5 : players < 5 ? 16 : 18;
    case "teams":
      return quick ? 2 : 10;
    case "gold":
      return quick ? 12 : ([65, 58, 52, 46, 40, 36, 34][players - 2] ?? 46);
    case "hide":
      return 0;
  }
}

/** Share of the island inside the dotted line at the start of a round. */
export const startSize = (players: number): number => [0.68, 0.76, 0.86][players - 2] ?? 1;

/** Powers that a player holds. */
export const POWERS = [
  "fire",
  "ice",
  "boom",
  "sale",
  "pair",
  "ghost",
  "call",
  "string",
  "pot",
  "twin",
  "coffee",
] as const;
export type Power = (typeof POWERS)[number];
/** What a jar can hold. The last three work at once and take no place. */
export const JARS = [...POWERS, "tray", "line", "glasses"] as const;
export type JarKind = (typeof JARS)[number];

export const TEAM_IDS = ["sun", "shade"] as const;
