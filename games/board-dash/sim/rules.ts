/** Every number that affects play. Seconds, stones and steps. */
export const RULES = {
  /** Stones from the start of a full match to the lily. */
  goal: 66,
  /** A quick match starts here instead. */
  quickStart: 42,
  /** After this many rounds the sun is up, and the frog in front wins. */
  rounds: 26,
  quickRounds: 9,
  /** How many dice lie on the pond, by number of players. */
  dice: [3, 3, 3, 4, 4, 5, 5],
  handSize: 3,
  leap: 3,
  tongue: 10,
  /** The last frog gets a card each round while it is at least this far behind the first. */
  giftGap: 9,
  knock: 3,
  toadstool: 4,
  slime: 3,
  roll: 1.3,
  choose: 14,
  /** When only one player is missing, the clock drops to this. */
  lastOne: 7,
  /** Time to see that everyone is ready. */
  allReady: 0.5,
  /** A choice this late still counts, because phones are slower than the clock. */
  grace: 0.4,
  show: 2,
  hop: 0.2,
  hopRest: 0.35,
  zip: 0.8,
  knockTime: 0.9,
  land: 1,
  /** The firefly crosses the lily between these times. */
  duelFrom: 2,
  duelTo: 3.4,
  duelAfter: 0.7,
  duelEnd: 1.8,
  duels: 3,
  over: 2.6,
} as const;

export const ALL_CARDS = ["flip", "elbows", "leap", "tongue", "sticky"] as const;
export type Card = (typeof ALL_CARDS)[number];
/** Everyone starts with the same two, so the first rounds are about reading people. */
export const FIRST_HAND: readonly Card[] = ["flip", "elbows"];
