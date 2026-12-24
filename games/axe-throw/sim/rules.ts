/** Every number that affects play. One unit is about the length of a hand axe. */
export const RULES = {
  /** Axes each player can have in the wood. One more throw takes back the one that pays least. */
  axes: 3,
  /** From `crowd` players on, so that the wood stays readable. */
  crowdAxes: 2,
  crowd: 6,
  flightSeconds: 0.6,
  /** From one throw to the next. */
  reloadSeconds: 1.4,
  /** Units sideways per radian of flick. */
  aimGain: 11,
  /** Finger speed, in screen heights per second, that lands in the middle. */
  middleSpeed: 3.2,
  /** Units up each time the finger is e times faster. */
  liftGain: 4.4,
  wallX: 8.4,
  wallTop: 4.6,
  wallBottom: -4.2,
  /** A throw this far outside the rim still sticks. */
  rimForgive: 0.15,
  /** An axe that lands this close to another player's axe knocks it out. */
  knockRadius: 0.45,
  /** The same for axes of the leader, which sit loose. */
  crownRadius: 0.75,
  /** Rings from the middle outwards: share of the radius, and points at each bell. */
  rings: [
    { to: 0.2, points: 5 },
    { to: 0.45, points: 4 },
    { to: 0.72, points: 3 },
    { to: Number.POSITIVE_INFINITY, points: 2 },
  ],
  knotPoints: 8,
  /** Paid at once for knocking out an axe of whoever wears the crown. */
  bounty: 3,
  knotRadius: 0.42,
  /** Where a knot may grow, as a share of the radius. */
  knotFrom: 0.52,
  knotTo: 0.76,
  /** The first bell of a target comes later, because it takes a few throws to find the range. */
  firstBell: 14,
  nextBell: 11,
  bells: 3,
  tableSeconds: 4,
  playoffSeconds: 9,
  /** Time to see the last axe before the results. */
  endSeconds: 2,
  /** Every point on the last target of a full match counts this often. */
  lastTimes: 2,
} as const;
