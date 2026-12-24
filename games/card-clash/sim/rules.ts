/** Every number that affects play lives here. Times are in seconds. */
export const RULES = {
  hours: 12,
  /** How far ahead of the hand a card may be. The same hour is always allowed. */
  reach: 3,
  /** Cards of each hour, and cuckoos, in the deck. A bigger group needs a bigger deck. */
  copies: 4,
  cuckoos: 3,
  crowd: 5,
  crowdCopies: 6,
  crowdCuckoos: 4,
  /** Cards that everyone starts with. */
  hand: 6,
  crowdHand: 5,
  /** Time from one strike of the clock to the next, at the start and at the end of a deal. */
  beatFrom: 2.2,
  beatTo: 1.6,
  /** The same when nobody played and the hand moves by itself. */
  idleBeat: 1.1,
  /** How long a last card must stand. */
  stand: 3.5,
  /** Taps on cards that do not match, while a rival's card can be knocked. One more, and no knock until a new card lies there. */
  freeTaps: 1,
  /** New cards for a player whose last card was knocked back. */
  lastPenalty: 1,
  deals: 5,
  /** Two players are quicker, so they get one deal more. */
  duelDeals: 6,
  dealTime: 75,
  intro: 3.2,
  score: 6,
  final: 3.5,
  /** Points for the player whose last card stands, on top of one for each rival with more cards. */
  standPoints: 2,
  lastTimes: 2,
  playoffHand: 3,
  playoffTime: 9,
  playoffs: 1,
};
