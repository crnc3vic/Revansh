/** Every number that affects play. Units are table units and seconds. */
export const RULES = {
  /** Half the length and half the depth of the table top. Owls defend x = -halfX. */
  halfX: 22,
  halfZ: 12,
  corner: 3.5,

  sets: 3,
  setSeconds: 75,
  goalsToWin: 4,
  readySeconds: 1.2,
  /** Pause before overtime, with everyone back in place. */
  overtimeSeconds: 2.4,
  goalSeconds: 2.4,
  breakSeconds: 3.5,

  /** Half the opening of a gate at the start of a set, for 2, 3 and 4 figures in a team. */
  gate: [2.7, 3.2, 3.8],
  /** Added to each side of your own gate for every goal your team scores. */
  gatePerGoal: 1,
  /** How fast both gates open in overtime, on each side. */
  gateOvertime: 0.16,
  gateMax: 8.2,
  gateSlide: 3,

  figure: 1.1,
  speed: 12.5,
  carrySpeed: 10.8,
  chargeSpeed: 7.5,
  acceleration: 14,

  puck: 0.62,
  puckDrag: 0.42,
  puckBounce: 0.86,
  /** Gap between figure and puck in which the figure can take or hit it. */
  reach: 0.55,
  /** The same for a press, a little kinder. */
  pressReach: 1,
  /** A puck that arrives faster than this bounces off. */
  catchSpeed: 25,
  passSpeed: 21,
  shotSpeed: 37,
  volleySpeed: 41,
  chargeSeconds: 0.5,
  /** Seconds before the shooter can take the puck again. */
  letGo: 0.22,

  lungeSpeed: 27,
  lungeSeconds: 0.2,
  lungeEvery: 0.95,
  staggerSeconds: 0.5,
  /** After a stagger nobody can stagger you again for this long. */
  safeSeconds: 1.1,
  knock: 15,
  /** A press this long before the puck arrives, or before a lunge is ready, still counts. */
  buffer: 0.12,

  /** A carrier loses the puck after this long. The TV shows it. */
  holdSeconds: 6,
  thumpAfter: 5,
  thumpSpeed: 24,

  assistSeconds: 5,
  points: { goal: 3, assist: 2, save: 2, steal: 1 },
} as const;
