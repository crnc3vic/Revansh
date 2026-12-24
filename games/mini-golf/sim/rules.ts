/** Every number that affects play. One unit is a little less than the width of a ball. */
export const RULES = {
  ball: 0.6,
  /** A flick at this finger speed, in screen heights per second, rolls `middleRoll` units on flat felt. */
  middleSpeed: 3.2,
  middleRoll: 15,
  /** How much a faster finger adds. Below 1, so that a hasty flick is not a disaster. */
  speedPower: 0.6,
  topSpeed: 27,
  /** Small slips of the thumb count only this much. A flick straight to the side counts in full. */
  slip: 0.8,
  /** Loss of speed in units per second, each second. */
  felt: 8,
  wool: 26,
  /** Share of the speed that is left after a hit. */
  wallBounce: 0.72,
  ballBounce: 0.92,
  /** A sewn-on button throws the ball back at least this fast. */
  buttonKick: 9,
  spinnerHalfWidth: 0.45,
  zipPush: 34,
  zipSpeed: 21,
  zipHalfWidth: 1.5,
  pocketRadius: 1.15,
  pocketSeconds: 0.45,
  pocketSpeed: 9,
  /** Within `cup` and slower than `cupSpeed` a ball drops. Slow balls roll in from `cupPull` away. */
  cup: 0.85,
  cupSpeed: 7.5,
  cupPull: 1.6,
  goldRadius: 0.75,
  /** A ball in the tea returns to where it was hit from after this time. */
  teaSeconds: 1.1,
  /** A player can putt below this speed, and after `patience` seconds below `slowSpeed`. */
  readySpeed: 0.5,
  patience: 3.5,
  slowSpeed: 4,
  /** A flick this short before the ball is ready still counts. */
  early: 0.25,
  /** Points for the first, second and third ball in. Everyone after that gets the last number. */
  points: [7, 4, 2, 1],
  gold: 2,
  ace: 2,
  /** For everyone who got in with the fewest putts on this hole. Pays for aim, as the places pay for speed. */
  fewest: 3,
  /** Taken from the leader by a putt that hits their ball. Each rival can do it once on a hole. */
  steal: 1,
  /** A softer touch than this, in units per second, steals nothing. */
  stealSpeed: 2,
  /** Points on the last hole of a full match count this often. */
  lastTimes: 2,
  introSeconds: 2,
  holeSeconds: 40,
  /** Once a ball is in, the others have this long. */
  closingSeconds: 10,
  /** Balls that still roll when the time is up may finish, for at most this long. */
  settleSeconds: 3,
  beatSeconds: 1,
  tableSeconds: 3,
  playoffSeconds: 15,
  endSeconds: 2,
  holes: 9,
  quickHoles: 2,
} as const;
