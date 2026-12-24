/** Every number that affects play lives here. Metres and seconds. */
export const RULES = {
  /** Half the width of the goal, and its height. Wider than a real one, because it may hold seven keepers. */
  halfWidth: 4.2,
  height: 2.6,
  /** From the spot to the line. */
  distance: 11,
  ball: 0.2,
  /** Left and right begin this far from the middle. */
  side: 1.4,

  tipSeconds: 5,
  aimSeconds: 7,
  /** From the flick to the strike. Keepers read their tip and choose a side. */
  runSeconds: 2,
  afterSeconds: 2.6,
  /** Chance that one keeper hears the real side instead of the shooter's tip. Drawn for each keeper. */
  leak: 0.2,

  /** Metres to the side per radian of the flick. */
  aim: 7.6,
  /** Flicks at `softest` roll. At `hardest` they pass just under the bar. Faster ones go over it. */
  softest: 1,
  hardest: 7.5,
  lowest: 0.25,
  highest: 2.35,
  slowFlight: 1.15,
  fastFlight: 0.62,
  bend: 1.5,

  /** How far keepers may step from the middle of the goal, and how fast. */
  walk: 1.7,
  walkSpeed: 3.2,
  /** Distance from a keeper's feet to the gloves in a full dive. */
  dive: 2.7,
  diveSeconds: 0.34,
  holdUntil: 0.7,
  upAgain: 1.15,
  /** Distance from the line between hip and gloves within which the ball is saved. */
  reach: 0.7,

  goalPoints: 1,
  savePoints: 2,
  lastRound: 2,
  extraRounds: 2,
};

/** Kicks for each player, by number of players. */
export const ROUNDS = {
  full: [0, 0, 10, 6, 5, 4, 4, 3, 3],
  quick: [0, 0, 4, 3, 2, 2, 1, 1, 1],
};
